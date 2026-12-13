import React from "react";
import { Pocket } from "../types";
import { getColorString } from "../utils";
import { useAppContext, usePlugin } from "../hooks";
import { focusLigands, focusPocketResidues, resolveResidueNumbering } from "./MolstarComponent";
import FocusButtons from "./molstar/FocusButtons";
import "./PocketHeader.css";

interface PocketHeaderProps {
    pocket: Pocket;
    isExpanded: boolean;
    toggleExpand: (e: React.MouseEvent) => void;
}

const PocketHeader = ({ pocket, isExpanded, toggleExpand }: PocketHeaderProps) => {
    const plugin = usePlugin();
    const { loadedStructures, cryptoBenchResult } = useAppContext();
    const queryStructure = loadedStructures.find(structure => !structure.ahojStructure);

    const zoomToPocket = () => {
        if (!queryStructure || !cryptoBenchResult) return;
        const structureData = queryStructure.structure.cell?.obj?.data;
        const numbering = resolveResidueNumbering(plugin, pocket.residue_ids, cryptoBenchResult.input_structure, structureData);
        focusPocketResidues(plugin, queryStructure, pocket.residue_ids, numbering);
    };

    const zoomToLigand = () => {
        if (!queryStructure) return;
        focusLigands(plugin, queryStructure);
    };

    return (
    <div className="pocket-header" onClick={toggleExpand}>
        <div className="pocket-header-left">
            <span className="toggle-icon">{isExpanded ? "▼" : ">"}</span>
            <span className="pocket-id" style={{ color: getColorString(pocket.pocket_id) }}>
                Pocket {pocket.pocket_id}
            </span>
            <FocusButtons onPocket={zoomToPocket} onLigand={zoomToLigand} />
        </div>
        <span className="prediction-score">
            Score: {pocket.average_prediction.toFixed(3)}
        </span>
    </div>
    );
};

export default PocketHeader;
