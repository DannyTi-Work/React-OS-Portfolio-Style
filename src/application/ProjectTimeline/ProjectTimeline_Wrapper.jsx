import React from "react";
import { useWrapper } from "../../hook/useWrapper/useWrapper.js";
import { ProjectTimeline_App, ProjectTimeline_Executable } from "./ProjectTimeline_App.jsx";

export default function ProjectTimeline_Wrapper() {
    const {
        appRef,
        iconRef,
        isMounted,
        onClick_Open,
        onClick_Close,
        onClick_Minimize,
        onClick_Maximize,
    } = useWrapper("ProjectTimeline");

    return (
        <>
            <ProjectTimeline_Executable
                ref={iconRef}
                onClick_Open={onClick_Open}
            />

            {/* If "isMounted" is true, it will render Project Timeline */}
            {isMounted &&
                <ProjectTimeline_App
                    ref={appRef}
                    onClick_Close={onClick_Close}
                    onClick_Minimize={onClick_Minimize}
                    onClick_Maximize={onClick_Maximize}
                />
            }
        </>
    );
}
