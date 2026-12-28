import { useSyncExternalStore } from "react";
import { getFocusKey, subscribeFocusKey } from "../components/MolstarComponent";

/** Key of the pocket or ligand currently selected with a focus button, or null. */
export const useFocusKey = () => useSyncExternalStore(subscribeFocusKey, getFocusKey);
