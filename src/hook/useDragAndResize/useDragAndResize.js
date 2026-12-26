import React, {useEffect, useState} from "react";
import {useResizableApp} from "./Resize/ResizableApp.js";
import {useDraggableApp} from "./Drag/DraggableApp.js";
import {useDraggableIcon} from "./Drag/DraggableIcon.js";

export function useDragAndResize(appRef, iconRef, appId) {
    const [name, setName] = useState("")
    const {dimensions} = useResizableApp(appRef, appId)
    const {position: appPosition} = useDraggableApp(appRef, appId);
    const {position: iconPosition} = useDraggableIcon(iconRef);

    useEffect(() => {
        if (!appRef.current) return;

        const classList = appRef.current.classList
        setName(classList.toString())

    }, [appRef]);

    const appState = {
        name,
        appPosition,
        dimensions,
    }

    const iconState = {
        iconPosition
    }

    // // DEBUG
    // useEffect(() => {
    //     if (componentState.componentName.length === 0) return;
    
    //     // for more accurate log
    //     const timeout = setTimeout(() => {
    //         console.log("Component State Update:", componentState);
    //     }, 100);
    
    //     // Cleanup the timeout if the componentState changes quickly
    //     return () => clearTimeout(timeout);
    // }, [componentState]);

    return {appState, iconState}
}