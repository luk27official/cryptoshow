import { createContext } from "react";

import { AHoJStructure, LoadedStructure, Representation, StructureComponentType, CryptoBenchResult } from "../types";

export interface AppContextType {
    loadedStructures: LoadedStructure[];
    setLoadedStructures: React.Dispatch<React.SetStateAction<LoadedStructure[]>>;
    queryRepresentations: Record<StructureComponentType, Representation>;
    setQueryRepresentations: React.Dispatch<React.SetStateAction<Record<StructureComponentType, Representation>>>;
    queryColors: Record<StructureComponentType, string>;
    setQueryColors: React.Dispatch<React.SetStateAction<Record<StructureComponentType, string>>>;
    ahojRepresentations: Record<StructureComponentType, Representation>;
    setAhojRepresentations: React.Dispatch<React.SetStateAction<Record<StructureComponentType, Representation>>>;
    ahojColors: Record<StructureComponentType, string>;
    setAhojColors: React.Dispatch<React.SetStateAction<Record<StructureComponentType, string>>>;
    cryptoBenchResult: CryptoBenchResult | null;
    setCryptoBenchResult: React.Dispatch<React.SetStateAction<CryptoBenchResult | null>>;
    hasAhojEnsemble: boolean;
    setHasAhojEnsemble: React.Dispatch<React.SetStateAction<boolean>>;
    // Shared across all pockets' AHoJ tables: only one animation can play in the viewer at a time.
    playingStructure: AHoJStructure | undefined;
    setPlayingStructure: React.Dispatch<React.SetStateAction<AHoJStructure | undefined>>;
    preparingAnimationStructure: AHoJStructure | undefined;
    setPreparingAnimationStructure: React.Dispatch<React.SetStateAction<AHoJStructure | undefined>>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export default AppContext;
