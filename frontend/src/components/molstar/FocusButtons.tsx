interface FocusButtonsProps {
    onPocket: () => void;
    onLigand: () => void;
}

function FocusButtons({ onPocket, onLigand }: FocusButtonsProps) {
    return (
        <span className="focus-buttons">
            <button
                type="button"
                className="focus-button"
                title="Zoom to pocket. Click again to clear."
                onClick={(event) => {
                    event.stopPropagation();
                    onPocket();
                }}
            >
                Pocket
            </button>
            <button
                type="button"
                className="focus-button"
                title="Zoom to ligand. Click again to clear."
                onClick={(event) => {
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
