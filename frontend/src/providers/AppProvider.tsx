import React, { useState, ReactNode } from "react";
import { AHoJStructure, LoadedStructure, CryptoBenchResult, defaultAhojColors, defaultComponentRepresentations, defaultQueryColors } from "../types";
import AppContext from "../contexts/AppContext";

interface AppProviderProps {
    children: ReactNode;
}

export const AppProvider: React.FC<AppProviderProps> = ({ children }) => {
    const [loadedStructures, setLoadedStructures] = useState<LoadedStructure[]>([]);
    const [queryRepresentations, setQueryRepresentations] = useState(defaultComponentRepresentations);
    const [queryColors, setQueryColors] = useState(defaultQueryColors);
    const [ahojRepresentations, setAhojRepresentations] = useState(defaultComponentRepresentations);
    const [ahojColors, setAhojColors] = useState(defaultAhojColors);
    const [cryptoBenchResult, setCryptoBenchResult] = useState<CryptoBenchResult | null>(null);
    const [hasAhojEnsemble, setHasAhojEnsemble] = useState(false);
    const [playingStructure, setPlayingStructure] = useState<AHoJStructure | undefined>(undefined);
    const [preparingAnimationStructure, setPreparingAnimationStructure] = useState<AHoJStructure | undefined>(undefined);

    const value = {
        loadedStructures,
        setLoadedStructures,
        queryRepresentations,
        setQueryRepresentations,
        queryColors,
        setQueryColors,
        ahojRepresentations,
        setAhojRepresentations,
        ahojColors,
        setAhojColors,
        cryptoBenchResult,
        setCryptoBenchResult,
        hasAhojEnsemble,
        setHasAhojEnsemble,
        playingStructure,
        setPlayingStructure,
        preparingAnimationStructure,
        setPreparingAnimationStructure,
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};


