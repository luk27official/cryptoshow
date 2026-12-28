import "./MolstarControls.css";
import { RepresentationChange, StructureComponentType, StructureControlTarget } from "../types";
import { usePlugin, useAppContext, useFocusKey, useMolstarControls } from "../hooks";
import RepresentationSelect from "./molstar/RepresentationSelect";
import FocusButtons from "./molstar/FocusButtons";
import { focusLigands, focusPocketResidues, ligandFocusKey, pocketFocusKey, resolveResidueNumbering } from "./MolstarComponent";

const controlComponents: StructureComponentType[] = ["chain", "pocket", "ligand"];

function MolstarControls() {
    const plugin = usePlugin();
    const focusKey = useFocusKey();
    const {
        loadedStructures,
        setLoadedStructures,
        queryRepresentations,
        setQueryRepresentations,
        queryColors,
        setQueryColors,
        ahojRepresentations,
        setAhojRepresentations,
        ahojColors,
        setAhojColors,
        cryptoBenchResult,
        hasAhojEnsemble,
    } = useAppContext();

    const {
        updateRepresentation,
        resetCameraView,
        removeSuperposition
    } = useMolstarControls();

    const handleRepresentationChange = (change: RepresentationChange) => {
        const setRepresentations = change.target === "query" ? setQueryRepresentations : setAhojRepresentations;
        const setColors = change.target === "query" ? setQueryColors : setAhojColors;

        if (change.representationChanged) {
            setRepresentations(current => ({
                ...current,
                [change.structureComponentType]: change.representation,
            }));
        }

        if (change.colorChanged) {
            setColors(current => ({
                ...current,
                [change.structureComponentType]: change.color,
            }));
        }

        updateRepresentation(plugin, loadedStructures, change);
    };

    const handleResetCamera = () => {
        resetCameraView(plugin);
    };

    const handleRemoveSuperposition = () => {
        removeSuperposition(plugin, loadedStructures, setLoadedStructures);
    };

    const multipleStructuresLoaded = loadedStructures.filter(structure => structure.isVisible && structure.ahojStructure).length > 0;

    const query = loadedStructures.find(structure => !structure.ahojStructure);
    const topPocket = cryptoBenchResult
        ? [...cryptoBenchResult.pockets].sort((a, b) => b.average_prediction - a.average_prediction)[0]
        : undefined;

    const renderGroup = (target: StructureControlTarget, title: string) => {
        const representations = target === "query" ? queryRepresentations : ahojRepresentations;
        const colors = target === "query" ? queryColors : ahojColors;
        return (
            <details className="molstar-controls-panel">
                <summary className="molstar-controls-heading">
                    <span>{title}</span>
                    {target === "query" && (
                        <FocusButtons
                            pocketActive={!!query && !!topPocket && focusKey === pocketFocusKey(query, topPocket.residue_ids)}
                            ligandActive={!!query && focusKey === ligandFocusKey(query)}
                            pocketTitle="Zoom to the top-scoring pocket. Click again to clear."
                            onPocket={() => {
                                if (!query || !cryptoBenchResult || !topPocket) return;
                                const structureData = query.structure.cell?.obj?.data;
                                const numbering = resolveResidueNumbering(
                                    plugin,
                                    topPocket.residue_ids,
                                    cryptoBenchResult.input_structure,
                                    structureData
                                );
                                focusPocketResidues(plugin, query, topPocket.residue_ids, numbering);
                            }}
                            onLigand={() => {
                                if (!query) return;
                                focusLigands(plugin, query);
                            }}
                        />
                    )}
                </summary>
                <div className="molstar-controls-panel-body">
                    <div className="molstar-controls-row">
                        {controlComponents.map(componentType => (
                            <RepresentationSelect
                                key={`${target}-${componentType}`}
                                target={target}
                                componentType={componentType}
                                representation={representations[componentType]}
                                color={colors[componentType]}
                                onChange={handleRepresentationChange}
                            />
                        ))}
                    </div>
                </div>
            </details>
        );
    };

    return (
        <div className="molstar-controls-container">
            {renderGroup("query", "Query structure visual")}
            {hasAhojEnsemble && renderGroup("ahoj", "AHoJ structures visual")}
            <div className="molstar-controls-row molstar-controls-actions">
                <div className="molstar-control-button-container">
                    <button className="molstar-control-button" onClick={handleResetCamera}>Reset camera</button>
                </div>

                {multipleStructuresLoaded && (
                    <div className="molstar-control-button-container">
                        <button className="molstar-control-button" onClick={handleRemoveSuperposition}>Unload structures</button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default MolstarControls;
