import { useCallback } from "react";
import { PluginUIContext } from "molstar/lib/mol-plugin-ui/context";
import { Pocket } from "../types";
import { getResidueCoordinates, getResidueInformation, resolveResidueNumbering } from "../components/MolstarComponent";
import { calculatePocketQuery, createAHoJJobConfiguration } from "../services/AHoJConfigService";
import { useAppContext } from "./useApp";

export const useAHoJConfiguration = () => {
    const { loadedStructures } = useAppContext();

    const getAHoJJobConfiguration = useCallback((pocket: Pocket, plugin: PluginUIContext, structureId: string, inputStructure: string) => {
        const queryStructure = loadedStructures.find(structure => !structure.ahojStructure);
        const structureData = queryStructure?.structure.cell?.obj?.data;
        const numbering = resolveResidueNumbering(plugin, pocket.residue_ids, inputStructure, structureData);
        const coords = getResidueCoordinates(plugin, pocket.residue_ids, numbering, structureData);
        if (coords.length !== pocket.residue_ids.length) {
            throw new Error("Could not locate every pocket residue in the loaded structure.");
        }
        const query = calculatePocketQuery(pocket, coords, structureId, (residueId) => {
            const result = getResidueInformation(plugin, residueId, numbering, structureData);
            return result ?? undefined;
        });
        return createAHoJJobConfiguration(query);
    }, [loadedStructures]);

    return {
        getAHoJJobConfiguration
    };
};
