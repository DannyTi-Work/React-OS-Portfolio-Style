import {useCallback, useState} from "react";
import {useSaveRect} from "../../useSaveRect/useSaveRect.js";

export function OpenFunction(componentRef, setIsMounted, CONTROL_STATUS_DATA, CONTROL_STATUS_OPEN, onClick_Focus) {
    const {RectLoader} = useSaveRect();

    // Force render functionality
    const [, updateState] = useState();
    const forceRender = useCallback(() => updateState({}), []);

    const onClick_Open = useCallback(() => {
        setIsMounted(true)

        setTimeout(() => {
            const component = componentRef.current
            if (!component) return;

            component.setAttribute(CONTROL_STATUS_DATA, CONTROL_STATUS_OPEN)
            component.addEventListener("mousedown", onClick_Focus)
            RectLoader(componentRef)
            onClick_Focus();
            forceRender();
        }, 10); // <-- Set this to 10ms, to use the eventLoop callback queue
    }, [componentRef, onClick_Focus, setIsMounted, RectLoader, CONTROL_STATUS_DATA, CONTROL_STATUS_OPEN, forceRender]);

    return {onClick_Open}
}
