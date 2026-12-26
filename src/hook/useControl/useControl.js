import { useCallback, useRef, useState } from "react";
import { useOS } from "../../context/OSContext.jsx";

import { FocusFunction } from "./onFocus/FocusFunction.js";
import { MaximizeFunction } from "./appDimension/MaximizeFunction.js";
import { OpenFunction } from "./appVisibility/OpenFunction.js";
import { CloseFunction } from "./appVisibility/CloseFunction.js";
import { MinimizeFunction } from "./appVisibility/MinimizeFunction.js";

// Control Attribute
const CONTROL_STATUS_DATA = "app-control-status";
const CONTROL_STATUS_OPEN = "OPEN";
const CONTROL_STATUS_CLOSE = "CLOSE";
const CONTROL_STATUS_MINIMIZE = "MINIMIZE";

/**
 * Define value from an application
 *
 * @param {Element} componentRef
 * @param {string} appId
 * @returns
 */
export function useControl(componentRef, appId) {
    const [isMounted, setIsMounted] = useState(false);
    const closeTimerRef = useRef(null);
    const { reportAppFocused, clearFocusedApp, setAppOpen } = useOS();

    const onFocus = useCallback(() => {
        if (appId != null) reportAppFocused(appId);
    }, [appId, reportAppFocused]);

    // Control Function
    const { onClick_Focus } = FocusFunction(componentRef, onFocus);
    const { onClick_Maximize } = MaximizeFunction(componentRef);
    const { onClick_Open } = OpenFunction(componentRef, setIsMounted, CONTROL_STATUS_DATA, CONTROL_STATUS_OPEN, onClick_Focus, closeTimerRef)
    const { onClick_Close } = CloseFunction(componentRef, setIsMounted, CONTROL_STATUS_DATA, CONTROL_STATUS_CLOSE, onClick_Focus, closeTimerRef)
    const { onClick_Minimize } = MinimizeFunction(componentRef, setIsMounted, CONTROL_STATUS_DATA, CONTROL_STATUS_MINIMIZE, onClick_Focus)

    const handleOpen = useCallback((...args) => {
        if (appId != null) setAppOpen(appId, true);
        onClick_Open(...args);
    }, [appId, setAppOpen, onClick_Open]);

    const handleClose = useCallback((...args) => {
        if (appId != null) {
            clearFocusedApp(appId);
            setAppOpen(appId, false);
        }
        onClick_Close(...args);
    }, [appId, clearFocusedApp, setAppOpen, onClick_Close]);

    const handleMinimize = useCallback((...args) => {
        if (appId != null) clearFocusedApp(appId);
        onClick_Minimize(...args);
    }, [appId, clearFocusedApp, onClick_Minimize]);

    return {
        isMounted,
        onClick_Open: handleOpen,
        onClick_Close: handleClose,
        onClick_Minimize: handleMinimize,
        onClick_Maximize,
        onClick_Focus
    };
}
