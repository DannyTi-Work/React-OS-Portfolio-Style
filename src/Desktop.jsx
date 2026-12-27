import React from 'react'
import './Desktop.css'
import Taskbar from './application/Taskbar/Taskbar.jsx';
import Introduction_Wrapper from "./application/Introduction/Introduction_Wrapper.jsx";
import Contact_Wrapper from "./application/Contact/Contact_Wrapper.jsx";
import Note_Wrapper from "./application/Note/Note_Wrapper.jsx";
import ProjectTimeline_Wrapper from "./application/ProjectTimeline/ProjectTimeline_Wrapper.jsx";
import ProjectList_Wrapper from "./application/ProjectList/ProjectList_Wrapper.jsx";
import { OSProvider } from "./context/OSContext.jsx";


export default function Desktop() {

    return (
        <OSProvider>
            <div id="Desktop_Container">
                <Taskbar/>

                <Introduction_Wrapper />
                <Contact_Wrapper />
                <Note_Wrapper/>
                <ProjectTimeline_Wrapper />
                <ProjectList_Wrapper />
            </div>
        </OSProvider>
    )
}
