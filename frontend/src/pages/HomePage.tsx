import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTaskSubmission, useLocalStorage } from "../hooks";

import "./HomePage.css";
import InputTable from "../components/InputTable";

function HomePage() {
    const [pdbCode, setPdbCode] = useState("");
    const [fileData, setFileData] = useState<File | null>(null);

    const navigate = useNavigate();
    const { isLoading, resultStatus, submitTask } = useTaskSubmission();
    const { getLastFiveCompletedTasks } = useLocalStorage();

    const handleSubmit = async () => {
        const submittedTaskId = await submitTask(pdbCode, fileData);
        if (submittedTaskId) {
            // the viewer shows the progress and then the results; `submitted` makes it remember the finished task
            navigate(`/viewer?id=${submittedTaskId}`, { state: { submitted: true } });
        }
    };

    const lastCompletedTasks = getLastFiveCompletedTasks();

    return (
        <div className="homepage-container">
            <div>
                <h2>CryptoShow {window.location.port === "3000" && "(Dev Mode)"}</h2>
            </div>
            <div>
                <p>CryptoShow is an application for detection of protein binding sites utilizing the CryptoBench model and ESM-2 embeddings.</p>
            </div>
            <div className="card">
                <div className="card-row">
                    <InputTable
                        pdbCode={pdbCode}
                        fileData={fileData}
                        isLoading={isLoading}
                        setPdbCode={setPdbCode}
                        setFileData={setFileData}
                        handleSubmit={handleSubmit}
                    />
                </div>
            </div>
            {resultStatus &&
                <div className="card">
                    <h3>Task Status</h3>
                    <pre>{resultStatus}</pre>
                </div>
            }
            {lastCompletedTasks.length > 0 && <div className="card">
                <h3>Your Last Completed Tasks</h3>
                <ul>
                    {lastCompletedTasks.map((task: string, index: number) => (
                        // the .split() here considers the string to be ("<task-id> (<structure-name>)")
                        <li key={index}><a href={`./viewer?id=${task.split(" ")[0]}`}>{task}</a></li>
                    ))}
                </ul>
            </div>
            }
        </div>
    );
}

export default HomePage;