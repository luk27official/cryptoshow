import { Dispatch, SetStateAction, useCallback, useState } from "react";
import { PluginUIContext } from "molstar/lib/mol-plugin-ui/context";
import { AHoJStructure, ComponentAppearance, CryptoBenchResult, LoadedStructure } from "../types";
import { getApiUrl } from "../utils";
import {
    loadStructure,
    resetCamera,
    setLoadedStructureHidden,
    showLoadedStructureRepresentations
} from "../components/MolstarComponent";

const sameStructure = (loaded: LoadedStructure, structure: AHoJStructure) => {
    const stored = loaded.ahojStructure;
    if (!stored) return false;
    return stored.pdb_id === structure.pdb_id
        && stored.structure_file === structure.structure_file
        && stored.chains.join(",") === structure.chains.join(",")
        && stored.target_chains.join(",") === structure.target_chains.join(",");
};

const structureKey = (structure: AHoJStructure) => {
    return `${structure.pdb_id}|${structure.structure_file}|${structure.chains.join(",")}|${structure.target_chains.join(",")}`;
};

export const useAHoJStructureLoad = () => {
    const [loadingKey, setLoadingKey] = useState<string | null>(null);

    const findLoaded = useCallback((structure: AHoJStructure, loadedStructures: LoadedStructure[]) => {
        return loadedStructures.find(loaded => !loaded.isTrajectory && sameStructure(loaded, structure));
    }, []);

    const showStructure = useCallback(async (
        structure: AHoJStructure,
        plugin: PluginUIContext,
        cryptoBenchResult: CryptoBenchResult,
        appearance: ComponentAppearance,
        loadedStructures: LoadedStructure[],
        setLoadedStructures: Dispatch<SetStateAction<LoadedStructure[]>>
    ): Promise<LoadedStructure | undefined> => {
        const existing = findLoaded(structure, loadedStructures);
        if (existing?.isVisible) return existing;
        if (existing) {
            setLoadedStructureHidden(plugin, existing, false);
            await showLoadedStructureRepresentations(plugin, existing, appearance.representations, appearance.colors);
            setLoadedStructures(current => current.map(loaded => (
                !loaded.isTrajectory && sameStructure(loaded, structure) ? { ...loaded, isVisible: true } : loaded
            )));
            return existing;
        }
        if (!structure.structure_file_url) return;

        const key = structureKey(structure);
        setLoadingKey(key);
        try {
            const remotePath = structure.structure_file_url.replace(/^\//, "");
            const response = await fetch(getApiUrl(`/proxy/ahoj/${cryptoBenchResult.file_hash}/${remotePath}`));
            if (!response.ok) throw new Error(`Failed to fetch structure: ${response.status}`);

            const downloaded = await response.json();
            const fileName = downloaded.file_name || structure.structure_file;
            const loaded = await loadStructure(
                plugin,
                getApiUrl(`/file/${cryptoBenchResult.file_hash}/${fileName}`),
                undefined,
                structure,
                undefined,
                {
                    chain: appearance.representations.chain,
                    ligand: appearance.representations.ligand,
                    chainColor: appearance.colors.chain,
                    ligandColor: appearance.colors.ligand,
                }
            );
            await showLoadedStructureRepresentations(plugin, loaded, appearance.representations, appearance.colors);
            setLoadedStructures(current => {
                if (current.some(existing => !existing.isTrajectory && sameStructure(existing, structure))) return current;
                return [...current, loaded];
            });
            return loaded;
        } catch (error) {
            console.error("Error loading AHoJ structure:", error);
        } finally {
            setLoadingKey(null);
        }
    }, [findLoaded]);

    const toggleStructure = useCallback(async (
        structure: AHoJStructure,
        plugin: PluginUIContext,
        cryptoBenchResult: CryptoBenchResult,
        appearance: ComponentAppearance,
        loadedStructures: LoadedStructure[],
        setLoadedStructures: Dispatch<SetStateAction<LoadedStructure[]>>
    ) => {
        const existing = findLoaded(structure, loadedStructures);
        if (existing?.isVisible) {
            setLoadedStructureHidden(plugin, existing, true);
            setLoadedStructures(current => current.map(loaded => (
                !loaded.isTrajectory && sameStructure(loaded, structure) ? { ...loaded, isVisible: false } : loaded
            )));
            return;
        }
        const loaded = await showStructure(structure, plugin, cryptoBenchResult, appearance, loadedStructures, setLoadedStructures);
        if (loaded) resetCamera(plugin);
    }, [findLoaded, showStructure]);

    return {
        loadingKey,
        structureKey,
        findLoaded,
        toggleStructure,
        showStructure
    };
};
