interface FocusButtonsProps {
    onPocket: () => void;
    onLigand: () => void;
    pocketTitle?: string;
    ligandTitle?: string;
}

function FocusButtons({ onPocket, onLigand, pocketTitle, ligandTitle }: FocusButtonsProps) {
    return (
        <span className="focus-buttons">
            <button
                type="button"
                className="focus-button"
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
                className="focus-button"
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
