import { ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./InfoTip.css";

interface InfoTipProps {
    label: string;
    children: ReactNode;
}

const GAP = 6;
const EDGE = 8;

/**
 * A small "i" button that shows help text on hover or keyboard focus.
 * The bubble is portalled to <body> so scrollable containers (such as the
 * AHoJ results table) do not clip it.
 */
function InfoTip({ label, children }: InfoTipProps) {
    const id = useId();
    const triggerRef = useRef<HTMLButtonElement>(null);
    const bubbleRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [position, setPosition] = useState<{ top: number; left: number; } | null>(null);

    useLayoutEffect(() => {
        if (!open || !triggerRef.current || !bubbleRef.current) return;
        const trigger = triggerRef.current.getBoundingClientRect();
        const bubble = bubbleRef.current.getBoundingClientRect();
        const below = trigger.bottom + GAP + bubble.height <= window.innerHeight - EDGE;
        const top = below ? trigger.bottom + GAP : trigger.top - GAP - bubble.height;
        const centered = trigger.left + trigger.width / 2 - bubble.width / 2;
        const left = Math.min(Math.max(centered, EDGE), window.innerWidth - bubble.width - EDGE);
        setPosition({ top, left });
    }, [open]);

    useEffect(() => {
        if (!open) {
            setPosition(null);
            return;
        }
        const close = () => setOpen(false);
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") close();
        };
        window.addEventListener("scroll", close, true);
        window.addEventListener("resize", close);
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("scroll", close, true);
            window.removeEventListener("resize", close);
            window.removeEventListener("keydown", onKey);
        };
    }, [open]);

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                className="info-tip-trigger"
                aria-label={label}
                aria-describedby={open ? id : undefined}
                onMouseEnter={() => setOpen(true)}
                onMouseLeave={() => setOpen(false)}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onClick={(event) => event.stopPropagation()}
            >
                i
            </button>
            {open && createPortal(
                <div
                    ref={bubbleRef}
                    id={id}
                    role="tooltip"
                    className="info-tip-bubble"
                    style={position ?? { top: 0, left: 0, visibility: "hidden" }}
                >
                    {children}
                </div>,
                document.body
            )}
        </>
    );
}

export default InfoTip;
