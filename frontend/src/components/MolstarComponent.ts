import { createPluginUI } from "molstar/lib/mol-plugin-ui";
import { renderReact18 } from "molstar/lib/mol-plugin-ui/react18";
import { DefaultPluginUISpec } from "molstar/lib/mol-plugin-ui/spec";
import { Asset } from "molstar/lib/mol-util/assets";
import { StateObjectSelector } from "molstar/lib/mol-state";
import { StateTransforms } from "molstar/lib/mol-plugin-state/transforms";
import { MolScriptBuilder as MS } from "molstar/lib/mol-script/language/builder";
import { createStructureRepresentationParams } from "molstar/lib/mol-plugin-state/helpers/structure-representation-params";
import { Color } from "molstar/lib/mol-util/color";
import { Structure, StructureSelection, StructureElement, StructureProperties, Bond } from "molstar/lib/mol-model/structure";
import { Loci } from "molstar/lib/mol-model/loci";
import { PluginUIContext } from "molstar/lib/mol-plugin-ui/context";
import { Script } from "molstar/lib/mol-script/script";
import { setSubtreeVisibility } from "molstar/lib/mol-plugin/behavior/static/state";
import { TrajectoryFromModelAndCoordinates } from "molstar/lib/mol-plugin-state/transforms/model";
import { Download } from "molstar/lib/mol-plugin-state/transforms/data";
import { AnimateModelIndex } from "molstar/lib/mol-plugin-state/animation/built-in/model-index";
import { Bundle } from "molstar/lib/mol-model/structure/structure/element/bundle";
import { PluginCommands } from "molstar/lib/mol-plugin/commands";
import { CryptoBenchResult, Pocket, Point3D, MolstarResidue, RepresentationWithRef, LoadedStructure, AHoJStructure, OverPaintParams, ChainData, Representation, StructureComponentType } from "../types";
import { getColor, getWindowWidth } from "../utils";
import { getCurrentTheme } from "../hooks/useTheme";

const loadMolstarTheme = async () => {
    const theme = getCurrentTheme();
    if (theme === "dark") {
        await import("molstar/lib/mol-plugin-ui/skin/dark.scss");
    } else {
        await import("molstar/lib/mol-plugin-ui/skin/light.scss");
    }
};

/**
 * Initializes the Mol* plugin and sets up the layout.
 * @returns Mol* plugin instance
 */
export const initializePlugin = async () => {
    await loadMolstarTheme();

    const wrapper = document.getElementById("molstar-component")!;
    const windowWidth = getWindowWidth();
    const MolstarPlugin = await createPluginUI(
        {
            target: wrapper,
            render: renderReact18,
            spec: {
                ...DefaultPluginUISpec(),
                layout: {
                    initial: {
                        isExpanded: false,
                        showControls: true,
                        controlsDisplay: "reactive",
                        regionState: {
                            top: "hidden",
                            left: (windowWidth > 768) ? "collapsed" : "hidden",
                            bottom: "hidden",
                            right: "hidden"
                        }
                    }
                },
                components: {
                    remoteState: "none"
                }
            }
        });

    const currentTheme = getCurrentTheme();
    if (currentTheme === "dark") {
        const renderer = MolstarPlugin.canvas3d!.props.renderer;
        PluginCommands.Canvas3D.SetSettings(MolstarPlugin, { settings: { renderer: { ...renderer, backgroundColor: Color(0x1e1e1e) } } });
    }

    trackFocusSelection(MolstarPlugin);

    // Handle fullscreen mode: the class hides the rest of the page (see Visualization.css).
    // Hiding shortens the page, which loses the scroll positions, so they are put back on exit.
    const viewerColumn = wrapper.parentElement!;
    let pageScroll = 0;
    let columnScroll = 0;
    MolstarPlugin.layout.events.updated.subscribe(() => {
        const { isExpanded } = MolstarPlugin.layout.state;
        if (isExpanded === document.body.classList.contains("molstar-expanded")) return;

        if (isExpanded) {
            // Mol* has already pinned the body by now, so the page position comes from what it saved.
            pageScroll = MolstarPlugin.layout["rootState"]?.scrollTop ?? 0;
            columnScroll = viewerColumn.scrollTop;
        }
        document.body.classList.toggle("molstar-expanded", isExpanded);
        if (!isExpanded) {
            viewerColumn.scrollTop = columnScroll;
            document.scrollingElement!.scrollTop = pageScroll;
        }
    });

    return MolstarPlugin;
};

const hiddenUnless = (type: Representation, shown?: Representation) => {
    if (shown === undefined || type === shown) return undefined;
    return { initialState: { isHidden: true } };
};

const uniformColor = (color?: string) => {
    if (!color) return { color: "uniform" as const };
    return { color: "uniform" as const, colorParams: { value: Color.fromHexStyle(color) } };
};

const residueSelection = (residueIds: string[], numbering: ResidueNumbering) => {
    const byChain = new Map<string, number[]>();
    for (const residueId of residueIds) {
        const [chainId, seqId] = residueId.split("_");
        const position = Number(seqId);
        if (!chainId || Number.isNaN(position)) continue;
        const positions = byChain.get(chainId) ?? [];
        positions.push(position);
        byChain.set(chainId, positions);
    }

    const tests = [...byChain.entries()].map(([chainId, positions]) => MS.core.logic.and([
        MS.core.rel.eq([chainProperty(numbering), chainId]),
        MS.core.set.has([MS.set(...positions), seqProperty(numbering)]),
    ]));
    const residueTest = tests.length === 1 ? tests[0] : MS.core.logic.or(tests);
    return MS.struct.generator.atomGroups({ "residue-test": residueTest });
};

let currentFocusKey: string | null = null;
let currentFocusLoci: Loci | null = null;
const focusKeyListeners = new Set<() => void>();

const setFocus = (key: string | null, loci: Loci | null) => {
    currentFocusLoci = loci;
    if (currentFocusKey === key) return;
    currentFocusKey = key;
    focusKeyListeners.forEach(listener => listener());
};

export const getFocusKey = () => currentFocusKey;

export const subscribeFocusKey = (listener: () => void) => {
    focusKeyListeners.add(listener);
    return () => {
        focusKeyListeners.delete(listener);
    };
};

/** Drops the focus once its residues are no longer selected, e.g. deselected in the viewer or unloaded. */
const trackFocusSelection = (plugin: PluginUIContext) => {
    setFocus(null, null);
    const { selection } = plugin.managers.structure;
    selection.events.changed.subscribe(() => {
        if (currentFocusLoci && !selection.has(currentFocusLoci)) setFocus(null, null);
    });
};

const focusKeyPrefix = (loaded: LoadedStructure) => `${loaded.data.ref}:`;

export const isFocusInStructure = (key: string | null, loaded: LoadedStructure) => {
    return key !== null && key.startsWith(focusKeyPrefix(loaded));
};

export const pocketFocusKey = (loaded: LoadedStructure, residueIds: string[]) => {
    return `${focusKeyPrefix(loaded)}pocket:${residueIds.join(",")}`;
};

export const ligandFocusKey = (loaded: LoadedStructure, ligandNames: string[] = [], pocketResidueIds: string[] = []) => {
    const names = ligandNames.filter(name => name.trim() !== "");
    return `${focusKeyPrefix(loaded)}ligand:${names.join(",")}:${pocketResidueIds.join(",")}`;
};

const focusSelection = (plugin: PluginUIContext, data: Parameters<typeof Script.getStructureSelection>[1], query: ReturnType<typeof residueSelection>, key: string) => {
    if (currentFocusKey === key) {
        plugin.managers.interactivity.lociSelects.deselectAll();
        setFocus(null, null);
        return;
    }
    const selection = Script.getStructureSelection(query, data);
    const loci = StructureSelection.toLociWithSourceUnits(selection);
    if (Loci.isEmpty(loci)) return;
    plugin.managers.interactivity.lociSelects.deselectAll();
    plugin.managers.camera.focusLoci(loci);
    plugin.managers.interactivity.lociSelects.select({ loci });
    setFocus(key, loci);
};

export const focusPocketResidues = (plugin: PluginUIContext, loaded: LoadedStructure, residueIds: string[], numbering: ResidueNumbering) => {
    const data = loaded.structure.cell?.obj?.data;
    if (!data || residueIds.length === 0) return;
    focusSelection(plugin, data, residueSelection(residueIds, numbering), pocketFocusKey(loaded, residueIds));
};

// A ligand belongs to a pocket when any of its atoms is this close to a pocket residue.
const LIGAND_POCKET_RADIUS = 5;

export type LigandPocket = {
    residueIds: string[];
    numbering: ResidueNumbering;
};

/**
 * Focuses ligands in a structure. With a pocket, only the ligand copies in contact with
 * that pocket are selected, not every copy of the same compound in other chains or sites.
 */
export const focusLigands = (plugin: PluginUIContext, loaded: LoadedStructure, ligandNames: string[] = [], pocket?: LigandPocket) => {
    const data = loaded.structure.cell?.obj?.data;
    if (!data) return;
    const names = ligandNames.filter(name => name.trim() !== "");
    const nonPolymer = MS.core.rel.eq([MS.struct.atomProperty.macromolecular.entityType(), "non-polymer"]);
    const namedResidue = names.length > 0
        ? MS.core.logic.or([
            MS.core.set.has([MS.set(...names), MS.struct.atomProperty.macromolecular.auth_comp_id()]),
            MS.core.set.has([MS.set(...names), MS.struct.atomProperty.macromolecular.label_comp_id()]),
        ])
        : nonPolymer;
    // one group per ligand residue, so the proximity filter keeps or drops whole ligands
    const ligands = MS.struct.generator.atomGroups({
        "residue-test": namedResidue,
        "group-by": MS.struct.atomProperty.macromolecular.residueKey(),
    });
    const pocketResidueIds = pocket?.residueIds ?? [];
    const query = pocketResidueIds.length > 0
        ? MS.struct.filter.within({
            0: ligands,
            target: residueSelection(pocketResidueIds, pocket!.numbering),
            "max-radius": LIGAND_POCKET_RADIUS,
        })
        : ligands;
    focusSelection(plugin, data, query, ligandFocusKey(loaded, ligandNames, pocketResidueIds));
};

/**
 * Loads a structure and its trajectory (if present) into the Mol* plugin.
 * @param plugin Mol* plugin instance
 * @param structureUrl Structure URL
 * @param trajectoryUrl Trajectory URL (optional)
 * @param ahojStructure AHoJ structure object (optional)
 * @param prediction CryptoBench result object (optional)
 * @returns Loaded structure object containing the structure, data, and representations
 */
export const loadStructure = async (plugin: PluginUIContext, structureUrl: string, trajectoryUrl: string | undefined, ahojStructure: AHoJStructure | undefined, prediction: CryptoBenchResult | undefined, shown?: { chain: Representation; ligand: Representation; chainColor?: string; ligandColor?: string; }): Promise<LoadedStructure> => {
    let structureNameShort;

    // for aligned structures, we want to prettify the name if possible
    if (structureUrl.includes("/")) {
        const structureName = structureUrl.split("/").pop()!;
        const structureNameSplit = structureName.split("_");

        if (structureNameSplit.length >= 6) {
            structureNameShort = structureNameSplit[2] + "_" + structureNameSplit[5];
        }
    }

    const pdbData = await plugin.builders.data.download({
        url: Asset.Url(structureUrl),
        isBinary: false,
        label: structureNameShort ?? undefined
    }, { state: { isGhost: true } });

    let trajectory;
    let structure: StateObjectSelector;
    let polymer;

    const representations: RepresentationWithRef[] = [];

    if (structureUrl.endsWith("cif")) trajectory = await plugin.builders.structure.parseTrajectory(pdbData, "mmcif");
    else trajectory = await plugin.builders.structure.parseTrajectory(pdbData, "pdb");
    const model = await plugin.builders.structure.createModel(trajectory, { modelIndex: 0 });

    // we are loading the xtc file as well here
    if (trajectoryUrl) {
        const data = plugin.state.data.build().to(trajectory.ref).apply(Download, {
            url: Asset.Url(trajectoryUrl),
            isBinary: true,
            label: (structureNameShort ?? "") + "_traj"
        });
        const trajectoryData = await data.commit({ revertOnError: true });

        const provider = plugin.dataFormats.get("xtc");
        const coords = await provider!.parse(plugin, trajectoryData);

        trajectory = await plugin.build().to(trajectory.ref).apply(TrajectoryFromModelAndCoordinates, {
            modelRef: model.ref,
            coordinatesRef: coords.ref,
        }, { dependsOn: [model.ref, coords.ref] }).commit();

        const trajectoryModel = await plugin.builders.structure.createModel(trajectory);
        structure = await plugin.builders.structure.createStructure(trajectoryModel, { name: "model", params: {} });
        polymer = await plugin.builders.structure.tryCreateComponentStatic(structure, "polymer");
    }

    else {
        structure = await plugin.builders.structure.createStructure(model, { name: "model", params: {} });
        polymer = await plugin.builders.structure.tryCreateComponentStatic(structure, "polymer");
    }

    if (polymer) {
        const cartoon = await plugin.builders.structure.representation.addRepresentation(polymer, {
            type: "cartoon",
            ...uniformColor(shown?.chainColor),
        }, hiddenUnless("cartoon", shown?.chain));
        await plugin.build().commit();

        representations.push({ type: "cartoon", object: cartoon });

        if (!structureNameShort) {
            // only create molecular surface if not aligning, this one is really heavy
            const surface = await plugin.builders.structure.representation.addRepresentation(polymer, {
                type: "molecular-surface",
                ...uniformColor(shown?.chainColor),
            }, hiddenUnless("molecular-surface", shown?.chain));
            await plugin.build().commit();

            representations.push({ type: "molecular-surface", object: surface });
        }

        const ballAndStick = await plugin.builders.structure.representation.addRepresentation(polymer, {
            type: "ball-and-stick",
            ...uniformColor(shown?.chainColor),
        }, hiddenUnless("ball-and-stick", shown?.chain));
        await plugin.build().commit();

        representations.push({ type: "ball-and-stick", object: ballAndStick });

        const backbone = await plugin.builders.structure.representation.addRepresentation(polymer, {
            type: "backbone",
            ...uniformColor(shown?.chainColor),
        }, hiddenUnless("backbone", shown?.chain));
        await plugin.build().commit();

        representations.push({ type: "backbone", object: backbone });
    }

    if (prediction) {
        await overPaintStructureWithPrediction(plugin, representations, prediction);
    }

    // Always create ligand surface too: animation/aligned loads set structureNameShort and
    // used to skip it, which hid ligands when the default ligand representation is surface.
    const ligandRepresentations = await createLigandRepresentations(plugin, structure, true, shown?.ligand, shown?.ligandColor);

    const loadedStucture: LoadedStructure = {
        structure: structure,
        data: pdbData,
        polymerRepresentations: representations,
        pocketRepresentations: [],
        ligandRepresentations: ligandRepresentations,
        structureUrl: structureUrl,
        structureName: structureUrl.split("/").pop()!,
        isVisible: true,
        ahojStructure: ahojStructure
    };

    return loadedStucture;
};

/**
 * Creates ligand representations in the Mol* plugin for a given structure.
 * @param plugin Mol* plugin instance
 * @param structure Structure object
 */
const createLigandRepresentations = async (plugin: PluginUIContext, structure: StateObjectSelector, includeSurface: boolean, shown?: Representation, color?: string): Promise<RepresentationWithRef[]> => {
    const shownGroups = ["ion", "ligand", "lipid", "branched", "non-standard", "coarse"] as const;
    const representationTypes: Exclude<Representation, "none">[] = includeSurface
        ? ["cartoon", "ball-and-stick", "molecular-surface", "backbone"]
        : ["cartoon", "ball-and-stick", "backbone"];
    const representations: RepresentationWithRef[] = [];

    for (const group of shownGroups) {
        const component = await plugin.builders.structure.tryCreateComponentStatic(structure, group);
        if (!component) continue;

        for (const type of representationTypes) {
            const object = await plugin.builders.structure.representation.addRepresentation(component, {
                type: type,
                ...uniformColor(color),
            }, hiddenUnless(type, shown));
            representations.push({ type: type, object: object });
        }
    }

    await plugin.build().commit();
    return representations;
};

/**
 * Sets the visibility of a subtree in the Mol* plugin.
 * @param plugin Mol* plugin instance
 * @param representations Array of representations
 * @param representationType Type of representation to show 
 */
export const showOneRepresentation = async (
    plugin: PluginUIContext,
    representations: RepresentationWithRef[],
    representationType: Representation | null
) => {
    for (const representation of representations) {
        const isVisible = representation.type !== representationType;
        setSubtreeVisibility(plugin.state.data, representation.object.ref, isVisible);
    }
};

/**
 * Shows a specific polymer representation in the Mol* plugin.
 * @param plugin Mol* plugin instance
 * @param loadedStructure Loaded structure object
 * @param representationType Type of representation to show
 * @returns Promise that resolves when the representation is shown
 */
export const showOnePolymerRepresentation = async (
    plugin: PluginUIContext,
    loadedStructure: LoadedStructure,
    representationType: Representation | null
) => {
    return showOneRepresentation(plugin, loadedStructure.polymerRepresentations, representationType);
};

/**
 * Shows a specific pocket representation in the Mol* plugin.
 * @param plugin Mol* plugin instance
 * @param loadedStructure Loaded structure object
 * @param representationType Type of representation to show
 * @returns Promise that resolves when the representation is shown
 */
export const showOnePocketRepresentation = async (
    plugin: PluginUIContext,
    loadedStructure: LoadedStructure,
    representationType: Representation | null
) => {
    return showOneRepresentation(plugin, loadedStructure.pocketRepresentations, representationType);
};

export const setLoadedStructureHidden = (
    plugin: PluginUIContext,
    loaded: LoadedStructure,
    hidden: boolean
) => {
    setSubtreeVisibility(plugin.state.data, loaded.data.ref, hidden);
    // a hidden structure must not keep an invisible selection
    if (hidden && isFocusInStructure(currentFocusKey, loaded)) {
        plugin.managers.interactivity.lociSelects.deselectAll();
    }
};

export const showLoadedStructureRepresentations = async (
    plugin: PluginUIContext,
    loaded: LoadedStructure,
    selectedRepresentations: Record<StructureComponentType, Representation>,
    colors?: Record<StructureComponentType, string>
) => {
    await showOneComponentRepresentation(plugin, loaded, "chain", selectedRepresentations.chain);
    await showOneComponentRepresentation(plugin, loaded, "pocket", selectedRepresentations.pocket);
    await showOneComponentRepresentation(plugin, loaded, "ligand", selectedRepresentations.ligand);
    if (!colors) return;
    await setComponentColor(plugin, loaded, "chain", colors.chain);
    await setComponentColor(plugin, loaded, "pocket", colors.pocket);
    await setComponentColor(plugin, loaded, "ligand", colors.ligand);
};

export const showOneComponentRepresentation = async (
    plugin: PluginUIContext,
    loadedStructure: LoadedStructure,
    componentType: StructureComponentType,
    representationType: Representation
) => {
    const representations = componentRepresentations(loadedStructure, componentType);
    return showOneRepresentation(plugin, representations, representationType);
};

export const setComponentColor = async (
    plugin: PluginUIContext,
    loadedStructure: LoadedStructure,
    componentType: StructureComponentType,
    color: string
) => {
    const value = Color.fromHexStyle(color);

    for (const representation of componentRepresentations(loadedStructure, componentType)) {
        if (representation.overPaintRef) {
            await plugin.state.data.build().to(representation.object.ref).delete(representation.overPaintRef).commit();
            representation.overPaintRef = undefined;
        }

        await plugin.build().to(representation.object).update(old => ({
            ...old,
            colorTheme: { name: "uniform", params: { value } },
        })).commit();
    }
};

const componentRepresentations = (loadedStructure: LoadedStructure, componentType: StructureComponentType) => {
    if (componentType === "chain") return loadedStructure.polymerRepresentations;
    if (componentType === "pocket") return loadedStructure.pocketRepresentations;
    return loadedStructure.ligandRepresentations;
};

/**
 * Loads pockets into the Mol* plugin.
 * @param plugin Mol* plugin instance
 * @param structure Structure object (Mol*)
 * @param result CryptoBench result object
 * @param pocketId Pocket ID to load (null for all pockets)
 * @returns Promise containing Mol* representations that resolves when the pockets are loaded
 */
export const loadPockets = async (plugin: PluginUIContext, structure: StateObjectSelector, result: CryptoBenchResult, pocketId: number | null) => {
    const builder = plugin.state.data.build();
    const group = builder.to(structure).apply(StateTransforms.Misc.CreateGroup, { label: "Pockets" });

    const representations: RepresentationWithRef[] = [];
    const structureData = structure.cell?.obj?.data;
    const numbering = resolveResidueNumbering(plugin, result.residue_ids, result.input_structure, structureData);

    if (pocketId !== null) {
        const pocket = result.pockets[pocketId];
        createPocketFromJson(plugin, structure, pocket, `Pocket ${pocket.pocket_id}`, group, getColor(pocket.pocket_id), representations, numbering);
    }

    else {
        result.pockets.map((pocket) => {
            createPocketFromJson(plugin, structure, pocket, `Pocket ${pocket.pocket_id}`, group, getColor(pocket.pocket_id), representations, numbering);
        });
    }

    await builder.commit();

    const PocketLabelProvider = {
        label: (loci: Loci) => {
            if (StructureElement.Loci.is(loci)) {
                const loc = StructureElement.Loci.getFirstLocation(loci);
                if (!loc) return;

                const chainId = numbering === "label"
                    ? StructureProperties.chain.label_asym_id(loc)
                    : StructureProperties.chain.auth_asym_id(loc);
                const resId = numbering === "label"
                    ? StructureProperties.residue.label_seq_id(loc)
                    : StructureProperties.residue.auth_seq_id(loc);

                const idx = result.residue_ids.findIndex((e) => e === `${chainId}_${resId}`);
                if (idx === -1) return "";

                return `${result.clusters[idx] === -1 ? "No pocket" : `Pocket: ${result.clusters[idx]}`}, predicted score: ${result.prediction[idx].toFixed(3)}`;
            }
            return "";
        },
    };

    plugin.managers.lociLabels.addProvider(PocketLabelProvider);

    return representations;
};

/**
 * Creates a pocket representation in the Mol* plugin from a JSON object.
 * @param plugin Mol* plugin instance
 * @param structure Structure object (Mol*)
 * @param pocket Pocket object (CryptoBench result object)
 * @param groupName Group name for the state tree
 * @param group State object reference for the group
 * @param color Color for the representation
 * @param representations Array of pocket representations (mutable)
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const createPocketFromJson = async (plugin: PluginUIContext, structure: StateObjectSelector, pocket: Pocket, groupName: string, group: any, color: number, representations: RepresentationWithRef[], numbering: ResidueNumbering) => {
    const group2 = group.apply(StateTransforms.Misc.CreateGroup, { label: groupName });

    const queries = [];

    const chains = pocket.residue_ids.map((e) => e.split("_")[0]);
    const uniqueChains = [...new Set(chains)];

    for (const chain of uniqueChains) {
        const positions = pocket.residue_ids.flatMap(residueId => {
            const [chainId, seqId] = residueId.split("_");
            const position = Number(seqId);
            if (chainId !== chain || Number.isNaN(position)) return [];
            return [position];
        });
        if (positions.length === 0) continue;
        const query = MS.struct.generator.atomGroups({
            "chain-test": MS.core.rel.eq([chainProperty(numbering), chain]),
            "residue-test": MS.core.set.has([MS.set(...positions), seqProperty(numbering)]),
            "group-by": MS.struct.atomProperty.macromolecular.residueKey()
        });
        queries.push(query);
    }

    const union = MS.struct.modifier.union(queries);

    const resSelection = group2.apply(StateTransforms.Model.StructureSelectionFromExpression, { expression: union, label: groupName });

    const surface = resSelection.apply(StateTransforms.Representation.StructureRepresentation3D, createStructureRepresentationParams(plugin, structure.data, {
        type: "molecular-surface",
        color: "uniform",
        colorParams: { value: Color(color) },
        size: "physical",
        sizeParams: { scale: 1.05 },
    }));

    representations.push({ type: "molecular-surface", object: surface, id: pocket.pocket_id });

    const ballAndStick = resSelection.apply(StateTransforms.Representation.StructureRepresentation3D, createStructureRepresentationParams(plugin, structure.data, {
        type: "ball-and-stick",
        color: "uniform",
        colorParams: { value: Color(color) },
        size: "physical",
        sizeParams: { scale: 1.5 },
    }));

    representations.push({ type: "ball-and-stick", object: ballAndStick, id: pocket.pocket_id });

    const cartoon = resSelection.apply(StateTransforms.Representation.StructureRepresentation3D, createStructureRepresentationParams(plugin, structure.data, {
        type: "cartoon",
        color: "uniform",
        colorParams: { value: Color(color) },
        size: "uniform",
        sizeParams: { value: 1.05 },
    }));

    representations.push({ type: "cartoon", object: cartoon, id: pocket.pocket_id });

    const backbone = resSelection.apply(StateTransforms.Representation.StructureRepresentation3D, createStructureRepresentationParams(plugin, structure.data, {
        type: "backbone",
        color: "uniform",
        colorParams: { value: Color(color) },
    }));

    representations.push({ type: "backbone", object: backbone, id: pocket.pocket_id });
};

/**
 * Creates pocket representations for an AHoJ structure from residue ids (chain_seq).
 * Mirrors query-pocket reps so AHoJ pocket controls can toggle the same types.
 */
export const loadPocketFromResidueIds = async (
    plugin: PluginUIContext,
    structure: StateObjectSelector,
    residueIds: string[],
    numbering: ResidueNumbering,
    colorHex: string,
    label = "Pocket"
): Promise<RepresentationWithRef[]> => {
    if (residueIds.length === 0) return [];

    const builder = plugin.state.data.build();
    const group = builder.to(structure).apply(StateTransforms.Misc.CreateGroup, { label: "Pockets" });
    const representations: RepresentationWithRef[] = [];
    const pocket: Pocket = {
        pocket_id: 0,
        residue_ids: residueIds,
        prediction: [],
        average_prediction: 0,
    };
    createPocketFromJson(
        plugin,
        structure,
        pocket,
        label,
        group,
        Color.fromHexStyle(colorHex),
        representations,
        numbering
    );
    await builder.commit();
    return representations;
};

/**
 * Gets the selection from the chain ID and auth IDs for specified residues.
 * @param plugin Mol* plugin instance
 * @param chainId Chain ID
 * @param positions Array of residue positions
 * @returns Selection object
 */
/** CIF jobs store label_seq_id. PDB jobs store auth_seq_id. */
export type ResidueNumbering = "label" | "auth";

export const residueNumberingFor = (inputStructure: string): ResidueNumbering => {
    return inputStructure.toLowerCase().endsWith(".cif") ? "label" : "auth";
};

const chainProperty = (numbering: ResidueNumbering) => {
    return numbering === "label"
        ? MS.struct.atomProperty.macromolecular.label_asym_id()
        : MS.struct.atomProperty.macromolecular.auth_asym_id();
};

const seqProperty = (numbering: ResidueNumbering) => {
    return numbering === "label"
        ? MS.struct.atomProperty.macromolecular.label_seq_id()
        : MS.struct.atomProperty.macromolecular.auth_seq_id();
};

const structureDataFromPlugin = (plugin: PluginUIContext, structureData?: Structure) => {
    return structureData ?? plugin.managers.structure.hierarchy.current.structures[0]?.cell.obj?.data;
};

const getResidueSelection = (
    plugin: PluginUIContext,
    chainId: string,
    positions: number[],
    numbering: ResidueNumbering,
    structureData?: Structure
) => {
    const structure = structureDataFromPlugin(plugin, structureData);
    if (!structure) return undefined;

    const query = MS.struct.generator.atomGroups({
        "chain-test": MS.core.rel.eq([chainProperty(numbering), chainId]),
        "residue-test": MS.core.set.has([MS.set(...positions), seqProperty(numbering)]),
        "group-by": MS.struct.atomProperty.macromolecular.residueKey()
    });
    return Script.getStructureSelection(query, structure);
};

const firstResidueLocation = (
    plugin: PluginUIContext,
    chainId: string,
    position: number,
    numbering: ResidueNumbering,
    structureData?: Structure
) => {
    const sel = getResidueSelection(plugin, chainId, [position], numbering, structureData);
    if (!sel) return undefined;

    const loci = getStructureElementLoci(StructureSelection.toLociWithSourceUnits(sel));
    if (!loci || Loci.isEmpty(loci)) return undefined;

    const location = StructureElement.Loci.getFirstLocation(loci);
    if (!location?.unit) return undefined;
    return location;
};

//cc: https://github.com/scheuerv/molart/
/**
 * Gets the structure element loci from the given loci.
 * @param loci Loci object
 * @returns Element loci or undefined
 */
const getStructureElementLoci = (loci: Loci): StructureElement.Loci | undefined => {
    if (loci.kind == "bond-loci") {
        return Bond.toStructureElementLoci(loci);
    } else if (loci.kind == "element-loci") {
        return loci;
    }
    return undefined;
};

/**
 * Gets the coordinates of residues in the Mol* plugin.
 * @param plugin Mol* plugin instance
 * @param residues Array of residue strings (e.g., "A_1")
 * @returns Array of coordinates
 */
export const getResidueCoordinates = (
    plugin: PluginUIContext,
    residues: string[],
    numbering: ResidueNumbering,
    structureData?: Structure
) => {
    const coordinates: Point3D[] = [];

    for (const res of residues) {
        const location = firstResidueLocation(plugin, res.split("_")[0], Number(res.split("_")[1]), numbering, structureData);
        if (!location) continue;
        coordinates.push({ x: StructureProperties.atom.x(location), y: StructureProperties.atom.y(location), z: StructureProperties.atom.z(location) });
    }

    return coordinates;
};

/** Pick auth/label by which scheme actually finds the CryptoBench residue ids in Mol*. */
export const resolveResidueNumbering = (
    plugin: PluginUIContext,
    residueIds: string[],
    inputStructure: string,
    structureData?: Structure
): ResidueNumbering => {
    const preferred = residueNumberingFor(inputStructure);
    if (residueIds.length === 0) return preferred;

    const preferredHits = getResidueCoordinates(plugin, residueIds, preferred, structureData).length;
    if (preferredHits === residueIds.length) return preferred;

    const alternate: ResidueNumbering = preferred === "label" ? "auth" : "label";
    const alternateHits = getResidueCoordinates(plugin, residueIds, alternate, structureData).length;
    return alternateHits > preferredHits ? alternate : preferred;
};

/**
 * Gets the residue information from the Mol* plugin.
 * @param plugin Mol* plugin instance
 * @param residue Residue string (e.g., "A_1")
 * @returns Residue object containing information about the residue
 */
export const getResidueInformation = (
    plugin: PluginUIContext,
    residue: string,
    numbering: ResidueNumbering,
    structureData?: Structure
) => {
    const [chainId, seqId] = residue.split("_");
    const location = firstResidueLocation(plugin, chainId, Number(seqId), numbering, structureData);
    if (!location) return null;
    const r: MolstarResidue = {
        authName: StructureProperties.atom.auth_comp_id(location),
        name: StructureProperties.atom.label_comp_id(location),
        isHet: StructureProperties.residue.hasMicroheterogeneity(location),
        insCode: StructureProperties.residue.pdbx_PDB_ins_code(location),
        index: StructureProperties.residue.key(location),
        seqNumber: StructureProperties.residue.label_seq_id(location),
        authSeqNumber: StructureProperties.residue.auth_seq_id(location),
        chain: {
            asymId: StructureProperties.chain.label_asym_id(location),
            authAsymId: StructureProperties.chain.auth_asym_id(location),
            entity: {
                entityId: StructureProperties.entity.id(location),
                index: StructureProperties.entity.key(location)
            },
            index: StructureProperties.chain.key(location)
        }
    };

    return r;
};

/**
 * Removes a structure from the Mol* plugin state tree.
 * @param plugin Mol* plugin instance
 * @param ref Reference to the object to remove
 */
export const removeFromStateTree = async (plugin: PluginUIContext, ref: string) => {
    await plugin.state.data.build().delete(ref).commit();
};

/**
 * Plays an animation in the Mol* plugin.
 * @param plugin Mol* plugin instance
 * @param fps Frames per second for the animation
 */
export const playAnimation = (plugin: PluginUIContext, fps: number) => {
    plugin.managers.animation.play(AnimateModelIndex, {
        duration: { name: "computed", params: { targetFps: fps } },
        mode: { name: "loop", params: { direction: "forward" } }
    });
};

/**
 * Stops the current Mol* animation, if any.
 * @param plugin Mol* plugin instance
 */
export const stopAnimation = (plugin: PluginUIContext) => {
    void plugin.managers.animation.stop();
};

/**
 * Resets the camera in the Mol* plugin.
 * @param plugin Mol* plugin instance
 */
export const resetCamera = (plugin: PluginUIContext) => {
    plugin.canvas3d?.requestCameraReset();
};

/**
 * Sets the transparency of a structure in the Mol* plugin.
 * @param plugin Mol* plugin instance
 * @param alpha Transparency value (0-1)
 * @param representations Array of representations
 * @param structure Structure object (Mol*)
 */
export const setStructureTransparency = async (plugin: PluginUIContext, alpha: number, representations: RepresentationWithRef[], structure: StateObjectSelector) => {
    type TransparencyParams = {
        bundle: Bundle;
        value: number;
    };

    const params: TransparencyParams[] = [];

    const query = MS.struct.generator.all;
    const sel = Script.getStructureSelection(query, structure.cell!.obj!.data);
    const bundle = Bundle.fromSelection(sel);

    params.push({
        bundle: bundle,
        value: 1 - alpha
    });

    for (const element of representations) {
        const builder = plugin.state.data.build();
        if (element.transparentObjectRef) {
            builder.to(element.object.ref).delete(element.transparentObjectRef);
        }
        await builder.commit();

        const r = await plugin.state.data.build().to(element.object.ref).apply(StateTransforms.Representation.TransparencyStructureRepresentation3DFromBundle, { layers: params }).commit();
        element.transparentObjectRef = r.ref;
    }
};

/**
 * Overpaints the structure with grayscale colors based on the predicted scores.
 * @param plugin Mol* plugin instance
 * @param representations Array of representations
 * @param prediction CryptoBench result object containing the predicted scores
 * @returns void
 */
async function overPaintStructureWithPrediction(plugin: PluginUIContext, representations: RepresentationWithRef[], prediction: CryptoBenchResult) {
    const params: OverPaintParams[] = [];
    const thresholds = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0];
    const colors: Color[] = [];

    //create shades of gray
    for (let i = 0; i < thresholds.length; i++) {
        const colorShade = i * 15 + 120;
        colors.push(Color.fromRgb(colorShade, colorShade, colorShade));
    }

    const selections: ChainData[] = [];

    for (let i = 0; i < prediction.residue_ids.length; i++) {
        const residue = prediction.residue_ids[i];
        const splitResidue = residue.split("_");
        const chain = splitResidue[0];
        const id = Number(splitResidue[1]);
        const score = prediction.prediction[i];

        for (let y = 0; y < thresholds.length; y++) {
            if (score > thresholds[y]) {
                const element = selections.find(e => e.threshold === thresholds[y] && e.chainId == chain);
                if (element) {
                    element.residueNums.push(id);
                }
                else {
                    selections.push({ chainId: chain, residueNums: [id], threshold: thresholds[y] });
                }
                break;
            }
        }
    }

    const numbering = resolveResidueNumbering(plugin, prediction.residue_ids, prediction.input_structure);
    for (let i = 0; i < selections.length; i++) {
        const sel = getResidueSelection(plugin, selections[i].chainId, selections[i].residueNums, numbering);
        if (!sel) continue;
        const bundle = Bundle.fromSelection(sel);

        params.push({
            bundle: bundle,
            color: colors[thresholds.findIndex(e => e === selections[i].threshold)],
            clear: false
        });
    }

    for (const element of representations) {
        const builder = plugin.state.data.build();
        if (element.overPaintRef) {
            builder.to(element.object.ref).delete(element.overPaintRef);
        }
        await builder.commit();

        const r = await plugin.build().to(element.object).apply(StateTransforms.Representation.OverpaintStructureRepresentation3DFromBundle, { layers: params }).commit();
        element.overPaintRef = r.ref;
    }
}