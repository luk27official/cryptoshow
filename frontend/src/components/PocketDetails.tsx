import { Pocket } from "../types";
import { useAppContext } from "../hooks";
import "./PocketDetails.css";

interface PocketDetailsProps {
    pocket: Pocket;
}

const PocketDetails = ({ pocket }: PocketDetailsProps) => {
    const { cryptoBenchResult } = useAppContext();
    const structureName = cryptoBenchResult!.structure_name;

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
                    <summary className="pocket-residues-summary">
                        Residue scores ({pocket.residue_ids.length})
                    </summary>
                    <div className="pocket-residues-container">
                        <table className="pocket-residues-table">
                            <thead>
                                <tr>
                                    <th scope="col">Residue ID</th>
                                    <th scope="col">Score</th>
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
                <div className="pymol-export">
                    <span className="info-label">PyMOL visualization:</span>
                    <div className="info-value code-block">{pymolCommand}</div>
                </div>
            </div>
        </div>
    );
};

export default PocketDetails;
