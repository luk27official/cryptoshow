import "./MolstarControls.css";
import { RepresentationChange, StructureComponentType, StructureControlTarget } from "../types";
import { usePlugin, useAppContext, useMolstarControls } from "../hooks";
import RepresentationSelect from "./molstar/RepresentationSelect";
import FocusButtons from "./molstar/FocusButtons";
import { focusLigands, focusPocketResidues, resolveResidueNumbering } from "./MolstarComponent";

const controlComponents: StructureComponentType[] = ["chain", "pocket", "ligand"];

function MolstarControls() {
    const plugin = usePlugin();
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

    const renderGroup = (target: StructureControlTarget, title: string) => {
        const representations = target === "query" ? queryRepresentations : ahojRepresentations;
        const colors = target === "query" ? queryColors : ahojColors;
        return (
            <section className="molstar-controls-section">
                <h3 className="molstar-controls-heading">{title}</h3>
                {target === "query" && (
                    <div className="molstar-controls-row focus-row">
                        <FocusButtons
                            pocketTitle="Zoom to the top-scoring pocket. Click again to clear."
                            onPocket={() => {
                                const query = loadedStructures.find(structure => !structure.ahojStructure);
                                if (!query || !cryptoBenchResult) return;
                                const topPocket = [...cryptoBenchResult.pockets].sort(
                                    (a, b) => b.average_prediction - a.average_prediction
                                )[0];
                                if (!topPocket) return;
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
                                const query = loadedStructures.find(structure => !structure.ahojStructure);
                                if (!query) return;
                                focusLigands(plugin, query);
                            }}
                        />
                    </div>
                )}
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
            </section>
        );
    };

    return (
        <div className="molstar-controls-container">
            {renderGroup("query", "Query structure")}
            {hasAhojEnsemble && renderGroup("ahoj", "AHoJ structures")}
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
            {multipleStructuresLoaded && (
                <div className="molstar-controls-row">
                    <p>
                        To control the animation, use the button next to the "Model" label in the 3D viewer.
                    </p>
                    <p>
                        The animation shows the transformation of the AHoJ structure to the query structure (shown with transparency).
                        Both the pockets and the ligands are kept for clarity.
                    </p>
                </div>
            )}
        </div>
    );
}

export default MolstarControls;
