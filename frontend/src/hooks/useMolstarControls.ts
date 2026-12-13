import { Dispatch, SetStateAction, useCallback } from "react";
import { PluginUIContext } from "molstar/lib/mol-plugin-ui/context";
import {
    resetCamera,
    showOneComponentRepresentation,
    setComponentColor,
    removeFromStateTree,
    setStructureTransparency
} from "../components/MolstarComponent";
import {
    LoadedStructure,
    RepresentationChange
} from "../types";

export const useMolstarControls = () => {
    const updateRepresentation = useCallback((
        plugin: PluginUIContext,
        loadedStructures: LoadedStructure[],
        change: RepresentationChange
    ) => {
        loadedStructures.forEach(loadedStructure => {
            if (!loadedStructure.isVisible) return;
            const isAhojStructure = Boolean(loadedStructure.ahojStructure);
            if ((change.target === "ahoj") !== isAhojStructure) return;
            if (change.representationChanged) {
                showOneComponentRepresentation(plugin, loadedStructure, change.structureComponentType, change.representation);
            }
            if (change.colorChanged) {
                setComponentColor(plugin, loadedStructure, change.structureComponentType, change.color);
            }
        });
    }, []);

    const resetCameraView = useCallback((plugin: PluginUIContext) => {
        resetCamera(plugin);
    }, []);

    const removeSuperposition = useCallback(async (
        plugin: PluginUIContext,
        loadedStructures: LoadedStructure[],
        setLoadedStructures: Dispatch<SetStateAction<LoadedStructure[]>>
    ) => {
        const removed = new Set<string>();
        for (const structure of loadedStructures) {
            if (!structure.ahojStructure) continue;
            try {
                await removeFromStateTree(plugin, structure.data.ref);
                removed.add(structure.data.ref);
            } catch (error) {
                console.error("Failed to remove superimposed structure", structure.structureName, error);
            }
        }

        for (const structure of loadedStructures) {
            if (structure.ahojStructure) continue;
            await setStructureTransparency(plugin, 1, structure.polymerRepresentations, structure.structure);
            await setStructureTransparency(plugin, 1, structure.pocketRepresentations, structure.structure);
        }

        setLoadedStructures(current => current.filter(structure => !removed.has(structure.data.ref)));
        resetCamera(plugin);
    }, []);

    return {
        updateRepresentation,
        resetCameraView,
        removeSuperposition
    };
};
