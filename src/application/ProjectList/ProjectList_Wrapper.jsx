import React from "react";
import { useWrapper } from "../../hook/useWrapper/useWrapper.js";
import { ProjectList_App, ProjectList_Executable } from "./ProjectList_App.jsx";

export default function ProjectList_Wrapper() {
    const {
        appRef,
        iconRef,
        isMounted,
        onClick_Open,
        onClick_Close,
        onClick_Minimize,
        onClick_Maximize,
    } = useWrapper("ProjectList");

    return (
        <>
            <ProjectList_Executable
                ref={iconRef}
                onClick_Open={onClick_Open}
            />

            {/* If "isMounted" is true, it will render Project List */}
            {isMounted &&
                <ProjectList_App
                    ref={appRef}
                    onClick_Close={onClick_Close}
                    onClick_Minimize={onClick_Minimize}
                    onClick_Maximize={onClick_Maximize}
                />
            }
        </>
    );
}
