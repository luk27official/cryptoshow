interface FocusButtonsProps {
    onPocket: () => void;
    onLigand: () => void;
    pocketActive: boolean;
    ligandActive: boolean;
    pocketTitle?: string;
    ligandTitle?: string;
}

function FocusButtons({ onPocket, onLigand, pocketActive, ligandActive, pocketTitle, ligandTitle }: FocusButtonsProps) {
    return (
        <span className="focus-buttons">
            <button
                type="button"
                className={`focus-button${pocketActive ? " is-active" : ""}`}
                aria-pressed={pocketActive}
                title={pocketTitle ?? "Zoom to pocket. Click again to clear."}
                onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onPocket();
                }}
            >
                Pocket
            </button>
            <button
                type="button"
                className={`focus-button${ligandActive ? " is-active" : ""}`}
                aria-pressed={ligandActive}
                title={ligandTitle ?? "Zoom to ligand. Click again to clear."}
                onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onLigand();
                }}
            >
                Ligand
            </button>
        </span>
    );
}

export default FocusButtons;
