import { getApiUrl } from "../utils";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { loadPockets, initializePlugin, loadStructure, setComponentColor, showOneComponentRepresentation } from "../components/MolstarComponent";
import { PluginUIContext } from "molstar/lib/mol-plugin-ui/context";
import { PluginProvider } from "../providers/PluginProvider";
import { AppProvider } from "../providers/AppProvider";
import { useAppContext, useLocalStorage } from "../hooks";

import "./Visualization.css";
import ResultTable from "../components/ResultTable";
import MolstarControls from "../components/MolstarControls";
import ViewerColumn from "../components/ViewerColumn";

function VisualizationContent() {
    const {
        setLoadedStructures,
        queryRepresentations,
        queryColors,
        cryptoBenchResult,
        setCryptoBenchResult,
        setHasAhojEnsemble,
    } = useAppContext();

    const [plugin, setPlugin] = useState<PluginUIContext | null>(null);
    // Mol* must be created once per page: a second instance in the same container would leave
    // the controls acting on a plugin the user cannot see.
    const pluginInitStarted = useRef(false);
    const [taskFetchError, setTaskFetchError] = useState<string | null>(null);
    const [taskProgress, setTaskProgress] = useState<string | null>(null);

    const { addCompletedTask } = useLocalStorage();
    // set when the user got here by submitting the task, not by opening a link to it
    const isOwnTask = !!useLocation().state?.submitted;

    // get taskId from URL (viewer?id=taskId)
    const taskId = new URLSearchParams(window.location.search).get("id");

    useEffect(() => {
        if (!taskId) {
            return;
        }
        setCryptoBenchResult(null);
        setTaskFetchError(null);
        setTaskProgress(null);
        setLoadedStructures([]);
        setHasAhojEnsemble(false);

        let cancelled = false;

        const fetchData = async () => {
            if (cancelled) {
                return;
            }

            try {
                const response = await fetch(getApiUrl(`/task-status/${taskId}`));
                const data = await response.json();
                // a superseded run (e.g. React StrictMode's first mount in dev) must not store its result
                if (cancelled) {
                    return;
                }
                if (!response.ok) {
                    setTaskFetchError(data.error || "Task not found.");
                    return;
                }
                if (data.status === "FAILURE") {
                    setTaskFetchError(`${data.error || "Unknown error."} An error occurred. Please, consider reporting this issue via GitHub.`);
                    return;
                }
                // clears the message of an earlier failed attempt
                setTaskFetchError(null);

                // while the task runs, `result` only holds its progress message
                if (data.status === "SUCCESS" && data.result) {
                    if (isOwnTask) {
                        addCompletedTask(data.result.task_id, data.result.structure_name);
                    }
                    setCryptoBenchResult(data.result);
                } else {
                    setTaskProgress(data.result?.status ?? "Processing structure...");
                    setTimeout(() => fetchData(), 3000);
                }
            } catch (error) {
                if (cancelled) {
                    return;
                }
                console.error("Error fetching task status:", error);
                setTaskFetchError("Failed to fetch task status.");
                setTimeout(() => fetchData(), 3000);
            }
        };
        fetchData();

        return () => {
            cancelled = true;
        };
    }, [taskId, setCryptoBenchResult, setLoadedStructures, setHasAhojEnsemble, isOwnTask, addCompletedTask]);

    useEffect(() => {
        if (cryptoBenchResult && !plugin && !pluginInitStarted.current) {
            pluginInitStarted.current = true;
            const initPlugin = async () => {
                const pluginInstance = await initializePlugin();
                const loaded = await loadStructure(
                    pluginInstance,
                    getApiUrl(`/file/${cryptoBenchResult!.file_hash}/${cryptoBenchResult!.input_structure}`),
                    undefined,
                    undefined,
                    cryptoBenchResult,
                    {
                        chain: queryRepresentations.chain,
                        ligand: queryRepresentations.ligand,
                        ligandColor: queryColors.ligand,
                    }
                );
                showOneComponentRepresentation(pluginInstance, loaded, "chain", queryRepresentations.chain);
                const pocketReprs = await loadPockets(pluginInstance, loaded.structure, cryptoBenchResult!, null);
                loaded.pocketRepresentations = pocketReprs;
                showOneComponentRepresentation(pluginInstance, loaded, "pocket", queryRepresentations.pocket);
                await setComponentColor(pluginInstance, loaded, "pocket", queryColors.pocket);
                showOneComponentRepresentation(pluginInstance, loaded, "ligand", queryRepresentations.ligand);
                await setComponentColor(pluginInstance, loaded, "ligand", queryColors.ligand);
                setLoadedStructures(prevStructures => [...prevStructures, loaded]);
                setPlugin(pluginInstance);
            };
            initPlugin();
        }
    }, [cryptoBenchResult, plugin, queryRepresentations, queryColors, setLoadedStructures]);

    if (!taskId) {
        return (
            <div>
                <h2>3D Structure Viewer</h2>
                <p>Task ID not found in URL.</p>
            </div>
        );
    }

    if (taskFetchError) {
        return (
            <div>
                <h2>3D Structure Viewer</h2>
                <p>{taskFetchError}</p>
                <p>Click here to reset the page: <a href={`/viewer?id=${taskId}`}>Reset</a></p>
            </div>
        );
    }

    if (!cryptoBenchResult) {
        return (
            <div>
                <h2>3D Structure Viewer</h2>
                <p>{taskProgress ?? "Fetching task..."}</p>
                {taskProgress && <p>The results will appear here automatically. You can also save this page's address and come back later.</p>}
                <p>Click here to reset the page: <a href={`/viewer?id=${taskId}`}>Reset</a></p>
                <p>If this takes too long, either the computation is still in progress or you may have made a typo in the task id.</p>
            </div>
        );
    }

    return (
        <div>
            <h2 className="viewer-heading">Predicted pockets for {cryptoBenchResult.structure_name === "custom" ? "uploaded structure" : cryptoBenchResult.structure_name}</h2>
            <div className="viewer-container">
                <ViewerColumn>
                    <div className="viewer-3d" id="molstar-component"></div>
                    {plugin && <PluginProvider plugin={plugin}>
                        <MolstarControls />
                    </PluginProvider>}
                </ViewerColumn>
                <div className="right">
                    {cryptoBenchResult && plugin && (
                        <PluginProvider plugin={plugin}>
                            <ResultTable />
                        </PluginProvider>
                    )}
                </div>
            </div>
        </div>
    );
}


function Visualization() {
    return (
        <AppProvider>
            <VisualizationContent />
        </AppProvider>
    );
}

export default Visualization;
