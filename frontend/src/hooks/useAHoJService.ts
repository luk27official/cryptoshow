import { useCallback } from "react";
import { AHoJResponse } from "../types";
import { getApiUrl } from "../utils";

export const useAHoJService = () => {
    const submitJob = useCallback(async (config: string): Promise<{ job_id: string; } | null> => {
        try {
            const response = await fetch(getApiUrl("/proxy/ahoj/job"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: config
            });

            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error("Error submitting AHoJ job:", error);
            return null;
        }
    }, []);

    const getJobResult = useCallback(async (taskHash: string, ahojJobId: string): Promise<AHoJResponse | null> => {
        try {
            const response = await fetch(getApiUrl(`/proxy/ahoj/${taskHash}/api/ahoj/job/${ahojJobId}`));

            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error("Error fetching AHoJ job result:", error);
            return null;
        }
    }, []);

    const isJobDone = useCallback(async (taskHash: string, ahojJobId: string): Promise<boolean> => {
        const response = await fetch(getApiUrl(`/proxy/ahoj/${taskHash}/api/ahoj/job/${ahojJobId}/status`));
        const status = await response.json().catch(() => null);

        if (!response.ok) {
            const detail = status?.detail || status?.error || `HTTP ${response.status}`;
            throw new Error(`AHoJ job status failed for ${ahojJobId}: ${detail}`);
        }
        if (!status || typeof status.done !== "boolean") {
            throw new Error(`AHoJ job status missing for ${ahojJobId}`);
        }
        return status.done;
    }, []);

    const pollJobStatus = useCallback(async (taskHash: string, jobId: string, interval: number = 5000): Promise<AHoJResponse> => {
        while (true) {
            if (await isJobDone(taskHash, jobId)) {
                const result = await getJobResult(taskHash, jobId);
                if (result) {
                    return result;
                }
                throw new Error(`Failed to fetch AHoJ job result, jobId: ${jobId}`);
            }
            await new Promise(resolve => setTimeout(resolve, interval));
        }
    }, [getJobResult, isJobDone]);

    const createTrajectoryWebSocket = useCallback((animationTaskId: string): WebSocket => {
        return new WebSocket(
            `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws/task-status/${animationTaskId}`
        );
    }, []);

    return {
        submitJob,
        getJobResult,
        pollJobStatus,
        createTrajectoryWebSocket
    };
};
