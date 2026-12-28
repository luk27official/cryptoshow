import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import "./ViewerColumn.css";

interface ViewerColumnProps {
    children: ReactNode;
}

// ignores sub-pixel rounding and the small margins around the viewer and its controls
const TOLERANCE = 12;

/** Viewer column that scrolls on its own, with buttons to jump to the 3D viewer and to its controls. */
const ViewerColumn = ({ children }: ViewerColumnProps) => {
    const columnRef = useRef<HTMLDivElement>(null);
    const spacerRef = useRef<HTMLDivElement>(null);
    const [canScrollUp, setCanScrollUp] = useState(false);
    const [canScrollDown, setCanScrollDown] = useState(false);
    // how much of the column is below the window edge, which happens while the page is scrolled to its top
    const [belowWindow, setBelowWindow] = useState(0);

    const update = useCallback(() => {
        const column = columnRef.current;
        const spacer = spacerRef.current;
        if (!column || !spacer) return;

        const overflow = column.scrollHeight - spacer.offsetHeight - column.clientHeight;
        const scrollable = overflow > 1 && getComputedStyle(column).overflowY === "auto";
        const below = Math.max(0, Math.ceil(column.getBoundingClientRect().bottom - window.innerHeight));
        setBelowWindow(scrollable ? below : 0);
        setCanScrollUp(scrollable && column.scrollTop > TOLERANCE);
        setCanScrollDown(scrollable && column.scrollTop < overflow + below - TOLERANCE);
    }, []);

    useEffect(() => {
        const column = columnRef.current!;
        const observer = new ResizeObserver(update);
        observer.observe(column);
        for (const child of column.children) observer.observe(child);

        column.addEventListener("scroll", update, { passive: true });
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            observer.disconnect();
            column.removeEventListener("scroll", update);
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
        // children: the controls are added once the viewer is ready and must be observed too
    }, [update, children]);

    const scrollColumn = (top: number) => {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        columnRef.current?.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
    };

    return (
        <div className="left" ref={columnRef}>
            <div className="viewer-jump viewer-jump-top">
                {canScrollUp && (
                    <button type="button" className="viewer-jump-button" onClick={() => scrollColumn(0)}>
                        <span aria-hidden="true">↑</span> 3D viewer
                    </button>
                )}
            </div>
            {children}
            <div className="viewer-jump viewer-jump-bottom" style={{ bottom: belowWindow }}>
                {canScrollDown && (
                    <button type="button" className="viewer-jump-button" onClick={() => scrollColumn(columnRef.current!.scrollHeight)}>
                        <span aria-hidden="true">↓</span> Visual controls
                    </button>
                )}
            </div>
            {/* lets the end of the column scroll up past the window edge */}
            <div ref={spacerRef} style={{ height: belowWindow }} />
        </div>
    );
};

export default ViewerColumn;
