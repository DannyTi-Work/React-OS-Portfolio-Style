import {useCallback} from "react";

export function MinimizeFunction(componentRef, setIsMounted, CONTROL_STATUS_DATA, CONTROL_STATUS_MINIMIZE, onClick_Focus) {
    const onClick_Minimize = useCallback(() => {
        const component = componentRef.current;
        if (!component) return;

        setIsMounted(true)
        component.setAttribute(CONTROL_STATUS_DATA, CONTROL_STATUS_MINIMIZE)
        component.removeEventListener("mousedown", onClick_Focus)

    }, [componentRef, onClick_Focus, setIsMounted, CONTROL_STATUS_DATA, CONTROL_STATUS_MINIMIZE])

    return {onClick_Minimize}
}
