import React from "react";
import { Pocket } from "../types";
import { getColorString } from "../utils";
import { useAppContext, useFocusKey, usePlugin } from "../hooks";
import { focusLigands, focusPocketResidues, ligandFocusKey, pocketFocusKey, resolveResidueNumbering } from "./MolstarComponent";
import FocusButtons from "./molstar/FocusButtons";
import "./PocketHeader.css";

interface PocketHeaderProps {
    pocket: Pocket;
    isExpanded: boolean;
    toggleExpand: (e: React.MouseEvent) => void;
}

const PocketHeader = ({ pocket, isExpanded, toggleExpand }: PocketHeaderProps) => {
    const plugin = usePlugin();
    const focusKey = useFocusKey();
    const { loadedStructures, cryptoBenchResult } = useAppContext();
    const queryStructure = loadedStructures.find(structure => !structure.ahojStructure);

    const pocketNumbering = () => {
        if (!queryStructure || !cryptoBenchResult) return null;
        const structureData = queryStructure.structure.cell?.obj?.data;
        return resolveResidueNumbering(plugin, pocket.residue_ids, cryptoBenchResult.input_structure, structureData);
    };

    const zoomToPocket = () => {
        const numbering = pocketNumbering();
        if (!queryStructure || !numbering) return;
        focusPocketResidues(plugin, queryStructure, pocket.residue_ids, numbering);
    };

    const zoomToLigand = () => {
        const numbering = pocketNumbering();
        if (!queryStructure || !numbering) return;
        focusLigands(plugin, queryStructure, [], { residueIds: pocket.residue_ids, numbering });
    };

    return (
    <div className="pocket-header" onClick={toggleExpand}>
        <div className="pocket-header-left">
            <span className="toggle-icon">{isExpanded ? "▼" : ">"}</span>
            <span className="pocket-id" style={{ color: getColorString(pocket.pocket_id) }}>
                Pocket {pocket.pocket_id}
            </span>
            <FocusButtons
                onPocket={zoomToPocket}
                onLigand={zoomToLigand}
                pocketActive={!!queryStructure && focusKey === pocketFocusKey(queryStructure, pocket.residue_ids)}
                ligandActive={!!queryStructure && focusKey === ligandFocusKey(queryStructure, [], pocket.residue_ids)}
            />
        </div>
        <span className="prediction-score">
            Score: {pocket.average_prediction.toFixed(3)}
        </span>
    </div>
    );
};

export default PocketHeader;
