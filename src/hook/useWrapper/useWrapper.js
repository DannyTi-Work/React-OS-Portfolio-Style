import { useCallback, useEffect, useRef } from 'react';
import { useOS } from '../../context/OSContext.jsx';
import { clampComponentRect } from "../useSaveRect/useSaveRect.js";

import { useControl } from "../useControl/useControl.js";
import { useDragAndResize } from "../useDragAndResize/useDragAndResize.js";

export function useWrapper(appId) {
    const appRef = useRef(null);
    const iconRef = useRef(null);
    const { registerApp, setAppOpen } = useOS();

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
    } = useControl(appRef, appId);

    /**
    * Get drag and resize functionality,
    * this will return debug value
    * */
    const { appState, iconState } = useDragAndResize(appRef, iconRef, appId);

    // Open / restore / focus depending on the app's current state (used by Taskbar + Start menu)
    const activate = useCallback(() => {
        const status = appRef.current?.getAttribute("app-control-status");
        if (!isMounted || status === "MINIMIZE" || status === "CLOSE") {
            onClick_Open();
        } else {
            onClick_Focus();
        }
    }, [appRef, isMounted, onClick_Open, onClick_Focus]);

    useEffect(() => {
        if (!appId) return undefined;
        return registerApp(appId, { activate });
    }, [appId, registerApp, activate]);

    useEffect(() => {
        if (!appId) return;
        setAppOpen(appId, isMounted);
    }, [appId, isMounted, setAppOpen]);

    // Keep an open window's inline dimensions inside the current viewport/taskbar
    useEffect(() => {
        const handleResize = () => clampComponentRect(appRef);
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, [appRef]);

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
