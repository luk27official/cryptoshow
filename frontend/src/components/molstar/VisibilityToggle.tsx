import "./VisibilityToggle.css";

interface VisibilityToggleProps {
    visible: boolean;
    loading: boolean;
    disabled?: boolean;
    name: string;
    onToggle: () => void;
}

const EyeIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
    </svg>
);

const EyeOffIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10.7 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.2 3.1" />
        <path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5" />
        <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        <path d="m2 2 20 20" />
    </svg>
);

/** Eye button that shows or hides one structure in the 3D viewer. */
function VisibilityToggle({ visible, loading, disabled, name, onToggle }: VisibilityToggleProps) {
    const label = visible ? `Hide ${name} in the viewer` : `Show ${name} in the viewer`;
    return (
        <button
            type="button"
            className={`visibility-toggle${visible ? " is-visible" : ""}`}
            aria-pressed={visible}
            aria-label={label}
            title={loading ? `Loading ${name}…` : label}
            disabled={disabled || loading}
            onClick={onToggle}
        >
            {loading ? <span className="visibility-toggle-spinner" aria-hidden="true" /> : visible ? <EyeIcon /> : <EyeOffIcon />}
        </button>
    );
}

export default VisibilityToggle;
