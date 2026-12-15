import { useEffect, useState } from "react";

/**
 * Whether a horizontally scrollable element has content hidden past its right edge.
 * Re-checks on scroll and whenever the element or its content changes size.
 */
export const useOverflowRight = (element: HTMLElement | null) => {
    const [overflowRight, setOverflowRight] = useState(false);

    useEffect(() => {
        if (!element) return;
        const update = () => {
            setOverflowRight(element.scrollLeft + element.clientWidth < element.scrollWidth - 1);
        };
        update();
        element.addEventListener("scroll", update, { passive: true });
        const observer = new ResizeObserver(update);
        observer.observe(element);
        for (const child of Array.from(element.children)) observer.observe(child);
        return () => {
            element.removeEventListener("scroll", update);
            observer.disconnect();
        };
    }, [element]);

    return overflowRight;
};
