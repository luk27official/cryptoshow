import { Dispatch, SetStateAction, useCallback } from "react";
import {
    AHoJStructure,
    ComponentAppearance,
    LoadedStructure,
    TrajectoryTaskResult,
    CryptoBenchResult
} from "../types";
import { useAHoJService } from "./useAHoJService";
import { useAppContext } from "./useApp";
import {
    loadStructure,
    loadPocketFromResidueIds,
    playAnimation,
    stopAnimation,
    showOneComponentRepresentation,
    setComponentColor,
    resetCamera,
    setStructureTransparency,
    setLoadedStructureHidden,
    showLoadedStructureRepresentations,
    removeFromStateTree
} from "../components/MolstarComponent";
import { PluginUIContext } from "molstar/lib/mol-plugin-ui/context";
import { getApiUrl } from "../utils";

export const useAHoJAnimation = () => {
    // Shared through the app context so every pocket's AHoJ table sees the same animation state.
    const {
        playingStructure,
        setPlayingStructure,
        preparingAnimationStructure: loadingStructure,
        setPreparingAnimationStructure: setLoadingStructure,
    } = useAppContext();
    const { createTrajectoryWebSocket } = useAHoJService();

    const checkStructureEquivalence = useCallback((struct1: AHoJStructure | undefined, struct2: AHoJStructure): boolean => {
        if (!struct1) return false;
        return struct1.pdb_id === struct2.pdb_id &&
            struct1.structure_file === struct2.structure_file &&
            JSON.stringify(struct1.chains) === JSON.stringify(struct2.chains) &&
            JSON.stringify(struct1.target_chains) === JSON.stringify(struct2.target_chains);
    }, []);

    const checkStructureInLoadedStructures = useCallback((
        structure: AHoJStructure,
        loadedStructures: LoadedStructure[]
    ): boolean => {
        return loadedStructures.some(loaded =>
            loaded.ahojStructure &&
            !loaded.isTrajectory &&
            checkStructureEquivalence(loaded.ahojStructure, structure)
        );
    }, [checkStructureEquivalence]);

    const startAnimationTask = useCallback(async (
        structure: AHoJStructure,
        cryptoBenchResult: CryptoBenchResult
    ): Promise<string | null> => {
        try {
            await fetch(getApiUrl(`/proxy/ahoj/${cryptoBenchResult.file_hash}/${structure.structure_file_url}`));

            const res = await fetch(getApiUrl(`/animate/${cryptoBenchResult.file_hash}/${structure.structure_file}/${structure.target_chains.join(",")}`));
            if (!res.ok) throw new Error(`Failed to start animation task: ${res.statusText}`);

            const animationTask = await res.json();
            return animationTask.task_id;
        } catch (error) {
            console.error("Error starting animation task:", error);
            return null;
        }
    }, []);

    const restoreAfterAnimation = useCallback(async (
        plugin: PluginUIContext,
        appearance: ComponentAppearance,
        loadedStructures: LoadedStructure[],
        setLoadedStructures: Dispatch<SetStateAction<LoadedStructure[]>>
    ) => {
        stopAnimation(plugin);

        const removedRefs = new Set<string>();
        for (const loaded of loadedStructures) {
            if (loaded.isTrajectory) {
                try {
                    await removeFromStateTree(plugin, loaded.data.ref);
                } catch (error) {
                    console.error("Failed to remove trajectory structure", error);
                }
                removedRefs.add(loaded.data.ref);
                continue;
            }

            if (!loaded.ahojStructure) {
                await setStructureTransparency(plugin, 1, loaded.polymerRepresentations, loaded.structure);
                await setStructureTransparency(plugin, 1, loaded.pocketRepresentations, loaded.structure);
                continue;
            }

            if (loaded.isVisible) {
                setLoadedStructureHidden(plugin, loaded, false);
                await showLoadedStructureRepresentations(
                    plugin,
                    loaded,
                    appearance.representations,
                    appearance.colors
                );
            }
        }

        setLoadedStructures(current => current.filter(loaded => !removedRefs.has(loaded.data.ref)));
        setPlayingStructure(undefined);
        resetCamera(plugin);
    }, [setPlayingStructure]);

    const handleStopAnimation = useCallback(async (
        plugin: PluginUIContext,
        appearance: ComponentAppearance,
        loadedStructures: LoadedStructure[],
        setLoadedStructures: Dispatch<SetStateAction<LoadedStructure[]>>
    ) => {
        await restoreAfterAnimation(plugin, appearance, loadedStructures, setLoadedStructures);
    }, [restoreAfterAnimation]);

    const handlePlayAnimation = useCallback(async (
        structure: AHoJStructure & { type: string; },
        plugin: PluginUIContext,
        cryptoBenchResult: CryptoBenchResult,
        appearance: ComponentAppearance,
        loadedStructures: LoadedStructure[],
        setLoadedStructures: Dispatch<SetStateAction<LoadedStructure[]>>,
        pocketResidueIds: string[] = []
    ) => {
        if (loadingStructure) return;
        setLoadingStructure(structure);

        try {
            const animationTaskId = await startAnimationTask(structure, cryptoBenchResult);

            if (!animationTaskId) {
                setLoadingStructure(undefined);
                return;
            }

            const ws = createTrajectoryWebSocket(animationTaskId);

            ws.onerror = (err) => {
                console.error("WebSocket error:", err);
                setLoadingStructure(undefined);
                ws.close();
            };

            ws.onmessage = async (event) => {
                const data = event.data ? JSON.parse(event.data) : { status: "unknown" };

                if (data.status === "SUCCESS") {
                    ws.close();
                    const result: TrajectoryTaskResult = data.result;

                    const loadedStructure = await loadStructure(
                        plugin,
                        getApiUrl(`/file/${cryptoBenchResult.file_hash}/${result.trimmed_pdb}`),
                        getApiUrl(`/file/${cryptoBenchResult.file_hash}/${result.trajectory}`),
                        structure,
                        undefined,
                        {
                            chain: appearance.representations.chain,
                            ligand: appearance.representations.ligand,
                            chainColor: appearance.colors.chain,
                            ligandColor: appearance.colors.ligand,
                        }
                    );

                    if (pocketResidueIds.length > 0) {
                        loadedStructure.pocketRepresentations = await loadPocketFromResidueIds(
                            plugin,
                            loadedStructure.structure,
                            pocketResidueIds,
                            "auth",
                            appearance.colors.pocket
                        );
                    }

                    await showOneComponentRepresentation(plugin, loadedStructure, "chain", appearance.representations.chain);
                    await showOneComponentRepresentation(plugin, loadedStructure, "pocket", appearance.representations.pocket);
                    await showOneComponentRepresentation(plugin, loadedStructure, "ligand", appearance.representations.ligand);
                    if (loadedStructure.pocketRepresentations.length > 0) {
                        await setComponentColor(plugin, loadedStructure, "pocket", appearance.colors.pocket);
                    }

                    const removedRefs = new Set<string>();
                    for (const loaded of loadedStructures) {
                        if (!loaded.ahojStructure) {
                            await setStructureTransparency(plugin, 0.25, loaded.polymerRepresentations, loaded.structure);
                            await setStructureTransparency(plugin, 0.4, loaded.pocketRepresentations, loaded.structure);
                        } else if (loaded.isTrajectory) {
                            await removeFromStateTree(plugin, loaded.data.ref);
                            removedRefs.add(loaded.data.ref);
                        } else if (loaded.isVisible) {
                            // Hide in Mol* only — keep isVisible so Unload stays available.
                            setLoadedStructureHidden(plugin, loaded, true);
                        }
                    }

                    setLoadedStructures(current => [
                        ...current.filter(loaded => !removedRefs.has(loaded.data.ref)),
                        { ...loadedStructure, isTrajectory: true },
                    ]);

                    playAnimation(plugin, 10);
                    resetCamera(plugin);
                    setPlayingStructure(structure);
                    setLoadingStructure(undefined);
                } else if (data.status === "FAILURE") {
                    console.error("Animation task failed:", data.result || "Unknown error");
                    ws.close();
                    setLoadingStructure(undefined);
                }
            };
        } catch (error) {
            console.error("Error in animation:", error);
            setLoadingStructure(undefined);
        }
    }, [loadingStructure, setLoadingStructure, setPlayingStructure, createTrajectoryWebSocket, startAnimationTask]);

    return {
        loadingStructure,
        playingStructure,
        handlePlayAnimation,
        handleStopAnimation,
        checkStructureEquivalence,
        checkStructureInLoadedStructures
    };
};
