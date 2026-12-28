import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { CSSProperties, useState, useLayoutEffect, useRef } from "react";
import Visualization from "./pages/Visualization";
import HomePage from "./pages/HomePage";
import ErrorPage from "./pages/ErrorPage";
import AboutPage from "./pages/AboutPage";
import Header from "./components/Header";

function App() {
    const headerRef = useRef<HTMLDivElement>(null);
    const [headerHeight, setHeaderHeight] = useState(0);

    useLayoutEffect(() => {
        const updateHeight = () => {
            // The height is 0 while Mol* fullscreen hides the header; keep the last one so the page does not shift.
            if (headerRef.current?.offsetHeight) {
                setHeaderHeight(headerRef.current.offsetHeight);
            }
        };
        updateHeight();

        const resizeObserver = new ResizeObserver(updateHeight);
        if (headerRef.current) {
            resizeObserver.observe(headerRef.current);
        }

        return () => resizeObserver.disconnect();
    }, []);

    return (
        <Router>
            <div ref={headerRef} style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 99, width: "100%" }}>
                <Header />
            </div>
            <div style={{ paddingTop: `${headerHeight}px`, "--header-height": `${headerHeight}px` } as CSSProperties}>
                <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/viewer" element={<Visualization />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="*" element={<ErrorPage />} />
                </Routes>
            </div>
        </Router>
    );
}

export default App;
