import React, { useCallback, useEffect, useRef, useState } from "react";
import { AHoJResidueMapping, AHoJResponse, AHoJStructure } from "../types";
import { usePlugin, useAppContext, useAHoJAnimation, useAHoJStructureLoad, useFocusKey } from "../hooks";
import {
    focusLigands,
    focusPocketResidues,
    isFocusInStructure,
    ligandFocusKey,
    pocketFocusKey,
    loadPocketFromResidueIds,
    resetCamera,
    setComponentColor,
    showOneComponentRepresentation,
} from "./MolstarComponent";
import FocusButtons from "./molstar/FocusButtons";
import VisibilityToggle from "./molstar/VisibilityToggle";
import { attrResidueIds, fetchPocketResidueRows, pairMappedResidues, residuesForStructure, AHoJPocketResidueRow } from "../services/ahojPocketResidues";
import { LoadedStructure } from "../types";
import InfoTip from "./InfoTip";
import "./AHoJResults.css";

// Rows rendered per step: every rendered row costs layout and paint on each scroll, and one
// pocket's AHoJ result can hold ~1000 structures.
const ROWS_PER_PAGE = 50;

interface AHoJResultsProps {
    ahoJJobResult: AHoJResponse;
}

type SortField = "pdb_id" | "type" | "rmsd" | "sasa" | "chains" | "ligands";
type SortDirection = "asc" | "desc";

const AHoJResults = ({ ahoJJobResult }: AHoJResultsProps) => {
    const plugin = usePlugin();
    const focusKey = useFocusKey();
    const {
        loadedStructures,
        setLoadedStructures,
        ahojRepresentations,
        ahojColors,
        cryptoBenchResult
    } = useAppContext();

    const {
        loadingStructure,
        playingStructure,
        handlePlayAnimation,
        handleStopAnimation,
        checkStructureEquivalence
    } = useAHoJAnimation();
    const { loadingKey, structureKey, findLoaded, toggleStructure, showStructure } = useAHoJStructureLoad();

    const [visibleRows, setVisibleRows] = useState(ROWS_PER_PAGE);
    const [sortField, setSortField] = useState<SortField>("rmsd");
    const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
    const [pocketRows, setPocketRows] = useState<AHoJPocketResidueRow[] | null>(null);
    const pocketRowsRequest = useRef<Promise<AHoJPocketResidueRow[] | null> | null>(null);

    const apoStructures = ahoJJobResult.queries[0]?.found_apo.map(s => ({ ...s, type: "APO" })) || [];
    const holoStructures = ahoJJobResult.queries[0]?.found_holo.map(s => ({ ...s, type: "HOLO" })) || [];
    const alphaFoldStructures = ahoJJobResult.queries[0]?.found_alphafold.map(s => ({ ...s, type: "AlphaFold" })) || [];
    const allStructures = [...holoStructures, ...apoStructures, ...alphaFoldStructures];

    const sortedStructures = [...allStructures].sort((a, b) => {
        // numbers
        if (sortField === "rmsd" || sortField === "sasa") {
            // missing values go last in both directions
            const missing = sortDirection === "asc" ? Number.MAX_VALUE : -Number.MAX_VALUE;
            const valueA = a[sortField] ?? missing;
            const valueB = b[sortField] ?? missing;
            return sortDirection === "asc"
                ? valueA - valueB
                : valueB - valueA;
        }

        // strings
        if (sortField === "type" || sortField === "pdb_id") {
            const valueA = a[sortField]?.toString() || "";
            const valueB = b[sortField]?.toString() || "";
            return sortDirection === "asc"
                ? valueA.localeCompare(valueB)
                : valueB.localeCompare(valueA);
        }

        // arrays
        if (sortField === "chains" || sortField === "ligands") {
            const valueA = a[sortField]?.join(",") || "";
            const valueB = b[sortField]?.join(",") || "";
            return sortDirection === "asc"
                ? valueA.localeCompare(valueB)
                : valueB.localeCompare(valueA);
        }

        return 0;
    });

    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDirection(sortDirection === "asc" ? "desc" : "asc");
        } else {
            setSortField(field);
            setSortDirection("asc");
        }
    };

    const appearance = { representations: ahojRepresentations, colors: ahojColors };

    const query = ahoJJobResult.queries[0];

    const pocketResidueIds = (structure: AHoJStructure, rows: AHoJPocketResidueRow[] | null) => {
        const mapped: AHoJResidueMapping | undefined = structure.row_id
            ? query?.residue_mapping?.[structure.row_id]
            : undefined;
        if (mapped?.residues?.length) {
            const chains = mapped.chains?.length ? mapped.chains : structure.chains;
            return pairMappedResidues(chains, mapped.residues);
        }
        if (rows?.length) return residuesForStructure(structure, rows);
        return attrResidueIds(structure.attrs?.mapped_binding_residues, structure.chains);
    };

    const ensurePocketRows = useCallback(() => {
        if (query?.residue_mapping && Object.keys(query.residue_mapping).length > 0) return Promise.resolve(null);
        const zipUrl = typeof query?.result_zip_url === "string" ? query.result_zip_url : "";
        if (!cryptoBenchResult || !zipUrl) return Promise.resolve(null);
        if (!pocketRowsRequest.current) {
            pocketRowsRequest.current = fetchPocketResidueRows(cryptoBenchResult.file_hash, zipUrl)
                .then(rows => {
                    setPocketRows(rows);
                    return rows;
                })
                .catch(error => {
                    console.error("Error loading AHoJ pocket residues:", error);
                    pocketRowsRequest.current = null;
                    return null;
                });
        }
        return pocketRowsRequest.current;
    }, [cryptoBenchResult, query]);

    useEffect(() => {
        void ensurePocketRows();
    }, [ensurePocketRows]);

    const ensureAhojPockets = async (loaded: LoadedStructure, structure: AHoJStructure) => {
        if (loaded.pocketRepresentations.length === 0) {
            const rows = pocketRows ?? await ensurePocketRows();
            const residueIds = pocketResidueIds(structure, rows);
            if (residueIds.length === 0) return loaded;
            loaded.pocketRepresentations = await loadPocketFromResidueIds(
                plugin,
                loaded.structure,
                residueIds,
                "auth",
                ahojColors.pocket
            );
            setLoadedStructures(current => current.map(entry => (
                entry.data.ref === loaded.data.ref
                    ? { ...entry, pocketRepresentations: loaded.pocketRepresentations }
                    : entry
            )));
        }
        await showOneComponentRepresentation(plugin, loaded, "pocket", ahojRepresentations.pocket);
        await setComponentColor(plugin, loaded, "pocket", ahojColors.pocket);
        return loaded;
    };

    const withStructure = async (structure: AHoJStructure) => {
        if (!cryptoBenchResult) return;
        const loaded = await showStructure(structure, plugin, cryptoBenchResult, appearance, loadedStructures, setLoadedStructures);
        if (!loaded) return;
        return ensureAhojPockets(loaded, structure);
    };

    /** Prefer the visible animation trajectory over the hidden original while playing. */
    const withFocusStructure = async (structure: AHoJStructure) => {
        if (playingStructure && checkStructureEquivalence(playingStructure, structure)) {
            const trajectory = loadedStructures.find(loaded =>
                loaded.isTrajectory
                && loaded.ahojStructure
                && checkStructureEquivalence(loaded.ahojStructure, structure)
            );
            if (trajectory) return trajectory;
        }
        return withStructure(structure);
    };

    const stopAnimationPlayback = async () => {
        await handleStopAnimation(plugin, appearance, loadedStructures, setLoadedStructures);
    };

    const onPlayAnimation = async (structure: AHoJStructure & { type: string; }) => {
        if (!cryptoBenchResult) return;
        if (playingStructure && checkStructureEquivalence(playingStructure, structure)) {
            await stopAnimationPlayback();
            return;
        }
        if (playingStructure) {
            await stopAnimationPlayback();
        }
        const rows = pocketRows ?? await ensurePocketRows();
        handlePlayAnimation(
            structure,
            plugin,
            cryptoBenchResult,
            { representations: ahojRepresentations, colors: ahojColors },
            loadedStructures,
            setLoadedStructures,
            pocketResidueIds(structure, rows)
        );
    };

    const onToggleStructure = async (structure: AHoJStructure) => {
        if (!cryptoBenchResult) return;
        if (playingStructure && checkStructureEquivalence(playingStructure, structure)) {
            await stopAnimationPlayback();
        }
        const existing = findLoaded(structure, loadedStructures);
        if (existing?.isVisible) {
            await toggleStructure(structure, plugin, cryptoBenchResult, appearance, loadedStructures, setLoadedStructures);
            return;
        }
        const loaded = await withStructure(structure);
        // keep the camera when re-showing, so toggling back and forth compares structures in place
        if (loaded && !existing) resetCamera(plugin);
    };

    // the structure (or its animation trajectory) that holds the current pocket or ligand focus
    const focusedStructure = loadedStructures.find(loaded => loaded.ahojStructure && isFocusInStructure(focusKey, loaded));

    const shownRows = Math.min(visibleRows, sortedStructures.length);
    const moreRows = Math.min(shownRows + ROWS_PER_PAGE, sortedStructures.length);
    // back to the previous full page, so 909 shown goes to 900, not 859
    const fewerRows = Math.max(ROWS_PER_PAGE, Math.ceil(shownRows / ROWS_PER_PAGE) * ROWS_PER_PAGE - ROWS_PER_PAGE);

    const renderSortIndicator = (field: SortField) => {
        const active = sortField === field;
        const arrow = !active ? "↕" : sortDirection === "asc" ? "↑" : "↓";
        return <span className={`sort-indicator ${active ? "active" : ""}`} aria-hidden="true">{arrow}</span>;
    };

    return (
        <div className="ahoj-results">
            {allStructures.length > 0 ? (
                <>
                    <div className="ahoj-results-table-container">
                        <table className="ahoj-results-table">
                            <thead>
                                <tr>
                                    <th className="visibility-col" aria-label="Show in viewer"></th>
                                    <th className="animation-col">
                                        Animation
                                        <InfoTip label="About the animation">
                                            <p>
                                                Play shows the AHoJ structure transforming into the query structure,
                                                which is shown with transparency. Both the pockets and the ligands are kept for clarity.
                                            </p>
                                            <p>
                                                To control the animation, use the button next to the &ldquo;Model&rdquo; label in the 3D viewer.
                                            </p>
                                        </InfoTip>
                                    </th>
                                    <th onClick={() => handleSort("pdb_id")} className="sortable">
                                        Structure{renderSortIndicator("pdb_id")}
                                    </th>
                                    <th>OG Chains</th>
                                    <th onClick={() => handleSort("type")} className="sortable">
                                        Type{renderSortIndicator("type")}
                                    </th>
                                    <th onClick={() => handleSort("rmsd")} className="sortable">
                                        RMSD (Å){renderSortIndicator("rmsd")}
                                    </th>
                                    <th onClick={() => handleSort("sasa")} className="sortable">
                                        SASA (Å²){renderSortIndicator("sasa")}
                                    </th>
                                    <th onClick={() => handleSort("chains")} className="sortable">
                                        Chains{renderSortIndicator("chains")}
                                    </th>
                                    <th onClick={() => handleSort("ligands")} className="sortable ligands-col">
                                        Ligands{renderSortIndicator("ligands")}
                                    </th>
                                    <th>Focus</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sortedStructures.slice(0, shownRows).map((s, index) => {
                                    const loaded = findLoaded(s, loadedStructures);
                                    const isLoading = loadingKey === structureKey(s);
                                    const isPlaying = checkStructureEquivalence(playingStructure, s);
                                    const isPreparing = checkStructureEquivalence(loadingStructure, s);
                                    const focused = focusedStructure && checkStructureEquivalence(focusedStructure.ahojStructure, s)
                                        ? focusedStructure
                                        : undefined;
                                    const focusResidueIds = focused ? pocketResidueIds(s, pocketRows) : [];
                                    return (
                                    <tr key={`${s.pdb_id}_${s.structure_file}_${s.target_chains.join(",")}_${s.chains.join(",")}_${s.type}_${index}`}>
                                        <td className="visibility-col">
                                            <VisibilityToggle
                                                visible={!!loaded?.isVisible}
                                                loading={isLoading}
                                                disabled={!s.structure_file_url}
                                                name={`${s.pdb_id} ${s.chains.join(",")}`.trim()}
                                                onToggle={() => {
                                                    void onToggleStructure(s);
                                                }}
                                            />
                                        </td>
                                        <td className="animation-col">
                                            {(loaded?.isVisible || isPlaying || isPreparing) && (
                                                <button
                                                    className={`load-structure-button${isPlaying ? " stop" : ""}`}
                                                    onClick={() => {
                                                        void onPlayAnimation(s);
                                                    }}
                                                    disabled={isPreparing}
                                                >
                                                    {isPreparing ? "Loading..." : isPlaying ? "Stop" : "Play"}
                                                </button>
                                            )}
                                        </td>
                                        <td>
                                            {s.pdb_id.length === 4 ? (
                                                <a href={`https://www.rcsb.org/structure/${s.pdb_id}`} target="_blank" rel="noopener noreferrer">
                                                    {s.pdb_id}
                                                </a>
                                            ) : (
                                                s.uniprot_ids && s.uniprot_ids.length > 0 ? (
                                                    s.uniprot_ids.map((uniprotId, index) => (
                                                        <React.Fragment key={uniprotId}>
                                                            <a href={`https://alphafold.ebi.ac.uk/entry/AF-${uniprotId}-F1`} target="_blank" rel="noopener noreferrer">
                                                                {uniprotId}
                                                            </a>
                                                            {index < s.uniprot_ids.length - 1 && ", "}
                                                        </React.Fragment>
                                                    ))
                                                ) : (
                                                    s.pdb_id // if no uniprot IDs
                                                )
                                            )}
                                        </td>
                                        <td>{s.target_chains.join(", ")}</td>
                                        <td>{s.type}</td>
                                        <td>{s.rmsd ? s.rmsd.toFixed(2) : "N/A"}</td>
                                        <td>{s.sasa ? s.sasa.toFixed(2) : "N/A"}</td>
                                        <td>{s.chains.join(", ")}</td>
                                        <td className="ligands-col">{s.ligands.filter((e) => e !== "").length > 0 ? s.ligands.filter((e) => e !== "").join(", ") : "N/A"}</td>
                                        <td>
                                            <FocusButtons
                                                pocketActive={!!focused && focusKey === pocketFocusKey(focused, focusResidueIds)}
                                                ligandActive={!!focused && focusKey === ligandFocusKey(focused, s.ligands, focusResidueIds)}
                                                onPocket={() => {
                                                    void (async () => {
                                                        const rows = pocketRows ?? await ensurePocketRows();
                                                        const loaded = await withFocusStructure(s);
                                                        if (!loaded) return;
                                                        focusPocketResidues(
                                                            plugin,
                                                            loaded,
                                                            pocketResidueIds(s, rows),
                                                            "auth"
                                                        );
                                                    })();
                                                }}
                                                onLigand={() => {
                                                    void (async () => {
                                                        const rows = pocketRows ?? await ensurePocketRows();
                                                        const loaded = await withFocusStructure(s);
                                                        if (!loaded) return;
                                                        focusLigands(plugin, loaded, s.ligands, {
                                                            residueIds: pocketResidueIds(s, rows),
                                                            numbering: "auth",
                                                        });
                                                    })();
                                                }}
                                            />
                                        </td>
                                    </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    {sortedStructures.length > ROWS_PER_PAGE && (
                        <div className="rows-pager">
                            <span className="rows-pager-count">
                                {shownRows} of {sortedStructures.length} structures shown
                            </span>
                            {shownRows > ROWS_PER_PAGE && (
                                <button type="button" className="rows-pager-button" onClick={() => setVisibleRows(fewerRows)}>
                                    Show {shownRows - fewerRows} less
                                </button>
                            )}
                            {shownRows < sortedStructures.length && (
                                <button type="button" className="rows-pager-button" onClick={() => setVisibleRows(moreRows)}>
                                    Show {moreRows - shownRows} more
                                </button>
                            )}
                        </div>
                    )}
                </>
            ) : (
                <div className="no-results">No APO or HOLO structures found by AHoJ.</div>
            )}
        </div>
    );
};

export default AHoJResults;
