import React, { useCallback, useEffect, useRef, useState } from "react";
import { AHoJResidueMapping, AHoJResponse, AHoJStructure } from "../types";
import { usePlugin, useAppContext, useAHoJAnimation, useAHoJStructureLoad } from "../hooks";
import { focusLigands, focusPocketResidues } from "./MolstarComponent";
import FocusButtons from "./molstar/FocusButtons";
import { attrResidueIds, fetchPocketResidueRows, pairMappedResidues, residuesForStructure, AHoJPocketResidueRow } from "../services/ahojPocketResidues";
import "./AHoJResults.css";

interface AHoJResultsProps {
    ahoJJobResult: AHoJResponse;
}

type SortField = "pdb_id" | "type" | "rmsd" | "sasa" | "chains" | "ligands";
type SortDirection = "asc" | "desc";

const AHoJResults = ({ ahoJJobResult }: AHoJResultsProps) => {
    const plugin = usePlugin();
    const {
        loadedStructures,
        setLoadedStructures,
        ahojRepresentations,
        ahojColors,
        cryptoBenchResult
    } = useAppContext();

    const {
        loadingStructure,
        handlePlayAnimation,
        checkStructureEquivalence
    } = useAHoJAnimation();
    const { loadingKey, structureKey, findLoaded, toggleStructure, showStructure } = useAHoJStructureLoad();

    const [sortField, setSortField] = useState<SortField>("rmsd");
    const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
    const [pocketRows, setPocketRows] = useState<AHoJPocketResidueRow[] | null>(null);
    const pocketRowsRequest = useRef<Promise<AHoJPocketResidueRow[] | null> | null>(null);

    const apoStructures = ahoJJobResult.queries[0]?.found_apo.map(s => ({ ...s, type: "APO" })) || [];
    const holoStructures = ahoJJobResult.queries[0]?.found_holo.map(s => ({ ...s, type: "HOLO" })) || [];
    const alphaFoldStructures = ahoJJobResult.queries[0]?.found_alphafold.map(s => ({ ...s, type: "AlphaFold" })) || [];
    const allStructures = [...holoStructures, ...apoStructures, ...alphaFoldStructures];

    const sortedStructures = [...allStructures].sort((a, b) => {
        // numbers
        if (sortField === "rmsd" || sortField === "sasa") {
            const valueA = a[sortField] ?? Number.MAX_VALUE;
            const valueB = b[sortField] ?? Number.MAX_VALUE;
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

    const withStructure = async (structure: AHoJStructure) => {
        if (!cryptoBenchResult) return;
        return showStructure(structure, plugin, cryptoBenchResult, appearance, loadedStructures, setLoadedStructures);
    };

    const onPlayAnimation = (structure: AHoJStructure & { type: string; }) => {
        if (!cryptoBenchResult) return;
        handlePlayAnimation(
            structure,
            plugin,
            cryptoBenchResult,
            { representations: ahojRepresentations, colors: ahojColors },
            loadedStructures,
            setLoadedStructures
        );
    };

    const renderSortIndicator = (field: SortField) => {
        if (sortField !== field) return null;
        return sortDirection === "asc" ? " ↑" : " ↓";
    };

    return (
        <div className="ahoj-results">
            {allStructures.length > 0 ? (
                <div className="ahoj-results-table-container">
                    <table className="ahoj-results-table">
                        <thead>
                            <tr>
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
                                <th onClick={() => handleSort("ligands")} className="sortable">
                                    Ligands{renderSortIndicator("ligands")}
                                </th>
                                <th>Focus</th>
                                <th>Viewer</th>
                                <th>Animation</th>
                            </tr>
                        </thead>
                        <tbody>
                            {sortedStructures.map((s, index) => {
                                const loaded = findLoaded(s, loadedStructures);
                                const isLoading = loadingKey === structureKey(s);
                                return (
                                <tr key={`${s.pdb_id}_${s.structure_file}_${s.target_chains.join(",")}_${s.chains.join(",")}_${s.type}_${index}`}>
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
                                    <td>{s.ligands.filter((e) => e !== "").length > 0 ? s.ligands.filter((e) => e !== "").join(", ") : "N/A"}</td>
                                    <td>
                                        <FocusButtons
                                            onPocket={() => {
                                                void (async () => {
                                                    const rows = pocketRows ?? await ensurePocketRows();
                                                    const loaded = await withStructure(s);
                                                    if (!loaded) return;
                                                    focusPocketResidues(plugin, loaded, pocketResidueIds(s, rows), "auth");
                                                })();
                                            }}
                                            onLigand={() => {
                                                void withStructure(s).then(loaded => {
                                                    if (!loaded) return;
                                                    focusLigands(plugin, loaded, s.ligands);
                                                });
                                            }}
                                        />
                                    </td>
                                    <td>
                                        <button
                                            className={`load-structure-button ${loaded?.isVisible ? "loaded" : ""}`}
                                            onClick={() => {
                                                if (!cryptoBenchResult) return;
                                                toggleStructure(s, plugin, cryptoBenchResult, appearance, loadedStructures, setLoadedStructures);
                                            }}
                                            disabled={isLoading || !s.structure_file_url}
                                        >
                                            {isLoading ? "Loading..." : loaded?.isVisible ? "Unload" : "Load"}
                                        </button>
                                    </td>
                                    <td>
                                        <button
                                            className="load-structure-button"
                                            onClick={() => onPlayAnimation(s)}
                                            disabled={checkStructureEquivalence(loadingStructure, s)}
                                        >
                                            {loadingStructure && checkStructureEquivalence(loadingStructure, s) ? "Loading..." : "Play"}
                                        </button>
                                    </td>
                                </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="no-results">No APO or HOLO structures found by AHoJ.</div>
            )}
        </div>
    );
};

export default AHoJResults;
