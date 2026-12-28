import { Pocket } from "../types";
import { useAppContext } from "../hooks";
import CopyButton from "./CopyButton";
import "./PocketDetails.css";

interface PocketDetailsProps {
    pocket: Pocket;
}

const PocketDetails = ({ pocket }: PocketDetailsProps) => {
    const { cryptoBenchResult } = useAppContext();
    const structureName = cryptoBenchResult!.structure_name;

    const scores = pocket.prediction.map((e) => e.toFixed(3)).join(", ");
    const residuesText = `Residue-level scores: ${scores}\nResidue IDs: ${pocket.residue_ids.join(", ")}`;

    const residuesByChain: { [key: string]: string[]; } = {};
    pocket.residue_ids.forEach(residueId => {
        const [chain, resNum] = residueId.split("_");
        if (!residuesByChain[chain]) {
            residuesByChain[chain] = [];
        }
        residuesByChain[chain].push(resNum);
    });

    const chainSelectors = Object.entries(residuesByChain)
        .map(([chain, resNums]) => `(chain ${chain} and resi ${resNums.join("+")})`);

    const pymolCommand = `select s, ${structureName} and ( ${chainSelectors.join(" or ")} )`;

    return (
        <div className="pocket-details">
            <div className="pocket-info">
                <details open>
                    <summary className="pocket-details-summary">
                        Residue scores ({pocket.residue_ids.length})
                    </summary>
                    <div className="pocket-residues-container copy-host">
                        <table className="pocket-residues-table">
                            <thead>
                                <tr>
                                    <th scope="col">Residue ID</th>
                                    <th scope="col">
                                        Score
                                        <CopyButton
                                            text={residuesText}
                                            title="Copy the scores and residue IDs as comma-separated lists"
                                        />
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {pocket.residue_ids.map((residueId, i) => (
                                    <tr key={i}>
                                        <td>{residueId}</td>
                                        <td>{pocket.prediction[i].toFixed(3)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </details>
                <details open className="pymol-export">
                    <summary className="pocket-details-summary">PyMOL visualization</summary>
                    <div className="info-value code-block copy-host">
                        {pymolCommand}
                        <CopyButton text={pymolCommand} title="Copy the PyMOL selection command" />
                    </div>
                </details>
            </div>
        </div>
    );
};

export default PocketDetails;
