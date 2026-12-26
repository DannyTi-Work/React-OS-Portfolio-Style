import {useCallback} from "react";

const CONTROL_DIMENSION_DATA = "app-control-dimension";
const CONTROL_DIMENSION_MAXIMIZE = "MAXIMIZE";
const VIEWPORT_MARGIN = 8;

function getTaskbarHeight() {
    const taskbar = document.querySelector(".Taskbar_Container");
    return taskbar ? taskbar.getBoundingClientRect().height : 0;
}

function clampRectToViewport(rectDimension) {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const maxBottom = Math.max(VIEWPORT_MARGIN, viewportHeight - getTaskbarHeight() - VIEWPORT_MARGIN);

    const width = Math.max(0, Math.min(rectDimension.width, viewportWidth - VIEWPORT_MARGIN * 2));
    const height = Math.max(0, Math.min(rectDimension.height, maxBottom - VIEWPORT_MARGIN));
    const left = Math.max(VIEWPORT_MARGIN, Math.min(rectDimension.left, viewportWidth - width - VIEWPORT_MARGIN));
    const top = Math.max(VIEWPORT_MARGIN, Math.min(rectDimension.top, maxBottom - height));

    return { top, left, width, height };
}

function applyRect(component, rectDimension) {
    const { top, left, width, height } = clampRectToViewport(rectDimension);
    component.style.top = `${top}px`;
    component.style.left = `${left}px`;
    component.style.width = `${width}px`;
    component.style.height = `${height}px`;
}

export function clampComponentRect(componentRef) {
    const component = componentRef?.current ?? componentRef;
    if (!component) return;
    if (component.getAttribute(CONTROL_DIMENSION_DATA) === CONTROL_DIMENSION_MAXIMIZE) return;

    const rectDimension = component.getBoundingClientRect();
    applyRect(component, {
        top: rectDimension.top,
        left: rectDimension.left,
        width: rectDimension.width,
        height: rectDimension.height,
    });
}

export function useSaveRect() {
    // Set Rect of the component
    const RectSetter = useCallback((componentRef) => {
        if (!componentRef.current) return;
        if (componentRef.current.getAttribute(CONTROL_DIMENSION_DATA) === CONTROL_DIMENSION_MAXIMIZE) return;

        const component = componentRef.current;
        const appName = component.id.toString()
        const rectDimension = component.getBoundingClientRect();

        sessionStorage.setItem(appName, JSON.stringify(rectDimension))

    }, [])

    const RectGetter = useCallback((componentRef) => {
        const component = componentRef.current;
        const appName = component.id.toString()
        const rectDimension = JSON.parse(sessionStorage.getItem(appName))

        return {rectDimension, appName}
    }, [])

    const RectLoader = useCallback((componentRef) => {
        if (!componentRef.current) return;
        const component = componentRef.current;
        const {rectDimension} = RectGetter(componentRef);

        if (rectDimension === null) {
            /**
             * If there are no value in sessionStorage,
             * We will get component dimension and load again
             */
            RectSetter(componentRef);
            RectLoader(componentRef);
        } else if (componentRef.current.getAttribute(CONTROL_DIMENSION_DATA) === CONTROL_DIMENSION_MAXIMIZE) {
            // If detect application state is "Maximize"
            component.style.top = "0px";
            component.style.left = "0px";
            component.style.width = window.innerWidth + "px";
            component.style.height = window.innerHeight + "px";
        } else {
            applyRect(component, rectDimension);
        }
    }, [])

    return {RectSetter, RectGetter, RectLoader}
}