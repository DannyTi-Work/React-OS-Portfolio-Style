import {useRef} from 'react';

import {useControl} from "../useControl/useControl.js";
import {useDragAndResize} from "../useDragAndResize/useDragAndResize.js";

export function useWrapper() {
    const appRef = useRef(null);
    const iconRef = useRef(null);

    /**
    * Get all control functionality
    * from the application `title bar` 
    */
    const {
        isMounted,
        onClick_Open,
        onClick_Close,
        onClick_Minimize,
        onClick_Maximize,
        onClick_Focus
    } = useControl(appRef);

    /**
    * Get drag and resize functionality, 
    * this will return debug value
    * */
    const {appState, iconState} = useDragAndResize(appRef, iconRef);

    return {
        appRef,
        iconRef,
        isMounted,
        onClick_Open,
        onClick_Close,
        onClick_Minimize,
        onClick_Maximize,
        onClick_Focus,
        appState,           // Debug value
        iconState,          // Debug value
    };
}