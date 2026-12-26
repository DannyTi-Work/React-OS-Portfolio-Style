import { useCallback } from "react";
import { useSaveRect } from "../../useSaveRect/useSaveRect.js";

export function CloseFunction(componentRef, setIsMounted, CONTROL_STATUS_DATA, CONTROL_STATUS_CLOSE, onClick_Focus, closeTimerRef) {
    const { RectSetter } = useSaveRect();

    const onClick_Close = useCallback(() => {
        const component = componentRef.current;
        if (!component) return;

        component.setAttribute(CONTROL_STATUS_DATA, CONTROL_STATUS_CLOSE)
        component.removeEventListener("mousedown", onClick_Focus)
        RectSetter(componentRef)

        // Limit delayed timing for all animation no longer than 300ms
        if (closeTimerRef?.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
        closeTimerRef.current = setTimeout(() => {
            closeTimerRef.current = null;
            if (componentRef.current?.getAttribute(CONTROL_STATUS_DATA) === CONTROL_STATUS_CLOSE) {
                setIsMounted(false);
            }
        }, 300);
    }, [componentRef, onClick_Focus, RectSetter, setIsMounted, CONTROL_STATUS_DATA, CONTROL_STATUS_CLOSE, closeTimerRef]);

    return { onClick_Close }
}
