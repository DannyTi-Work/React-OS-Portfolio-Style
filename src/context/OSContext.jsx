import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { APPLICATIONS } from "../application/applications.js";

const OSContext = createContext(null);
const APP_ORDER = APPLICATIONS.map((application) => application.id);

export function OSProvider({ children }) {
    const controllersRef = useRef(new Map());
    const [openAppIds, setOpenAppIds] = useState([]);
    const [focusedAppId, setFocusedAppId] = useState(null);

    const registerApp = useCallback((appId, controller) => {
        controllersRef.current.set(appId, controller);
        return () => {
            if (controllersRef.current.get(appId) === controller) {
                controllersRef.current.delete(appId);
            }
        };
    }, []);

    const setAppOpen = useCallback((appId, isOpen) => {
        setOpenAppIds((previous) => {
            const isPresent = previous.includes(appId);
            if (isOpen && !isPresent) return [...previous, appId];
            if (!isOpen && isPresent) return previous.filter((id) => id !== appId);
            return previous;
        });
    }, []);

    const reportAppFocused = useCallback((appId) => {
        setFocusedAppId(appId);
    }, []);

    const clearFocusedApp = useCallback((appId) => {
        setFocusedAppId((current) => (current === appId ? null : current));
    }, []);

    const activateApp = useCallback((appId) => {
        const controller = controllersRef.current.get(appId);
        if (!controller) return;
        controller.activate();
    }, []);

    const orderedOpenAppIds = useMemo(
        () => APP_ORDER.filter((appId) => openAppIds.includes(appId)),
        [openAppIds]
    );

    const value = useMemo(() => ({
        applications: APPLICATIONS,
        openAppIds: orderedOpenAppIds,
        focusedAppId,
        registerApp,
        setAppOpen,
        reportAppFocused,
        clearFocusedApp,
        activateApp,
    }), [
        orderedOpenAppIds,
        focusedAppId,
        registerApp,
        setAppOpen,
        reportAppFocused,
        clearFocusedApp,
        activateApp,
    ]);

    return <OSContext.Provider value={value}>{children}</OSContext.Provider>;
}

export function useOS() {
    const context = useContext(OSContext);
    if (!context) {
        throw new Error("useOS must be used inside an OSProvider");
    }
    return context;
}
