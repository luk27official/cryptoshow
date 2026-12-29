import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTaskSubmission, useLocalStorage } from "../hooks";
import { useTheme } from "../hooks/useTheme";

import "./HomePage.css";
import InputTable from "../components/InputTable";

function HomePage() {
    const [pdbCode, setPdbCode] = useState("");
    const [fileData, setFileData] = useState<File | null>(null);

    const navigate = useNavigate();
    const { theme } = useTheme();
    const isDarkMode = theme === "dark";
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
            <div className="home-intro">
                <p>CryptoShow is an application for detection of cryptic binding sites using a finetuned ESM-2 model trained on the CryptoBench dataset.</p>
            </div>
            <details className="home-about">
                <summary>What are cryptic binding sites?</summary>
                <p>
                    Some binding sites are not visible in a protein's unbound conformation and only show up when the
                    protein reshapes upon ligand binding or through its own dynamics. These hidden binding sites (often
                    called <i>cryptic</i>) can turn proteins once considered &ldquo;undruggable&rdquo; into drug
                    targets, yet standard predictors tend to miss them. CryptoShow predicts and visualizes them.
                </p>
                <Link to="/about">Learn more &rarr;</Link>
            </details>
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
            <div className="home-footer">
                <p>CryptoShow is a part of services provided by ELIXIR &ndash; European research infrastructure for biological information.</p>
                <a href="https://elixir-europe.org/" target="_blank" rel="noopener noreferrer">
                    <img src={isDarkMode ? "/elixir-czech-dark.svg" : "/elixir-czech.svg"} alt="ELIXIR logo" width="120" height="96" />
                </a>
            </div>
        </div>
    );
}

export default HomePage;