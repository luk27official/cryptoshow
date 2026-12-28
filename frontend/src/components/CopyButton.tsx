import { useEffect, useState } from "react";
import "./CopyButton.css";

interface CopyButtonProps {
    text: string;
    title: string;
}

type CopyStatus = "idle" | "copied" | "failed";

const iconPaths: Record<CopyStatus, string> = {
    idle: "M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3",
    copied: "M3 8.5l3.5 3.5L13 4.5",
    failed: "M4 4l8 8M12 4l-8 8",
};

/** Overlay button: place it inside a positioned element with the `copy-host` class, which reveals it on hover. */
const CopyButton = ({ text, title }: CopyButtonProps) => {
    const [status, setStatus] = useState<CopyStatus>("idle");

    useEffect(() => {
        if (status === "idle") return;
        const timer = setTimeout(() => setStatus("idle"), 2000);
        return () => clearTimeout(timer);
    }, [status]);

    const copy = async () => {
        try {
            // navigator.clipboard is undefined outside secure contexts (plain http), which also lands in catch.
            await navigator.clipboard.writeText(text);
            setStatus("copied");
        } catch {
            setStatus("failed");
        }
    };

    const label = { idle: title, copied: "Copied!", failed: "Copy failed" }[status];

    return (
        <button type="button" className={`copy-button ${status}`} title={label} aria-label={label} onClick={copy}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                <path d={iconPaths[status]} />
            </svg>
        </button>
    );
};

export default CopyButton;
