import React, { forwardRef, useEffect, useRef, useState } from "react";

import { FiX } from "react-icons/fi";
import { FaWindowMinimize } from "react-icons/fa6";
import { MdFullscreen } from "react-icons/md";

import { APPLICATIONS } from "../applications.js";
import { formatDateTime } from "../../util/formatDateTime.js";
import { buildSkillList, loadProjectList, toExternalUrl } from "./projectListData.js";
import "./ProjectList.css";

const PROJECT_LIST_APP = APPLICATIONS.find((application) => application.id === "ProjectList");

const TABS = [
    { id: "projects", label: "[ Projects ]" },
    { id: "skills", label: "[ Skills ]" },
];

function formatPercent(share) {
    if (!Number.isFinite(share) || share <= 0) return "0%";
    if (share < 1) return "<1%";
    return `${Math.round(share)}%`;
}

function formatUpdated(value) {
    if (!value) return "Unknown";
    const [date] = formatDateTime(value);
    return date === "Invalid Date" ? "Unknown" : date;
}

export const ProjectList_Executable = forwardRef(({ onClick_Open }, iconRef) => {
    return (
        // Project List Executable
        <div
            id="ProjectList_Executable"
            className="Global_Executable_Setting"
            ref={iconRef}
            onDoubleClick={onClick_Open}
        >
            <div id="ProjectList_ImageIcon">
                <img src={PROJECT_LIST_APP.icon} alt="Project List Icon" />
            </div>
            <p>{PROJECT_LIST_APP.name}</p>
        </div>
    );
});

export const ProjectList_App = forwardRef(
    ({ onClick_Close, onClick_Minimize, onClick_Maximize }, appRef) => {
        const [activeTab, setActiveTab] = useState("projects");
        const [reloadToken, setReloadToken] = useState(0);
        const [projectList, setProjectList] = useState({
            status: "loading",
            projects: [],
            source: null,
        });
        const projectsTabRef = useRef(null);
        const skillsTabRef = useRef(null);

        useEffect(() => {
            let cancelled = false;
            setProjectList((previous) => ({ ...previous, status: "loading" }));

            loadProjectList()
                .then((result) => {
                    if (cancelled) return;
                    setProjectList({ status: "ready", projects: result.projects, source: result.source });
                })
                .catch(() => {
                    if (cancelled) return;
                    setProjectList({ status: "ready", projects: [], source: "snapshot" });
                });

            return () => {
                cancelled = true;
            };
        }, [reloadToken]);

        const isLoading = projectList.status === "loading";
        const { projects, source } = projectList;
        const skillList = buildSkillList(projects);
        const tabRefs = {
            projects: projectsTabRef,
            skills: skillsTabRef,
        };

        const handleTabKeyDown = (event, tabId) => {
            const currentIndex = TABS.findIndex((tab) => tab.id === tabId);
            let nextIndex = currentIndex;

            if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % TABS.length;
            else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
            else if (event.key === "Home") nextIndex = 0;
            else if (event.key === "End") nextIndex = TABS.length - 1;
            else return;

            event.preventDefault();
            const nextTab = TABS[nextIndex].id;
            setActiveTab(nextTab);
            tabRefs[nextTab].current?.focus();
        };

        const projectCountLabel = `${projects.length} ${projects.length === 1 ? "project" : "projects"}`;
        const skillCountLabel = `${skillList.length} ${skillList.length === 1 ? "skill" : "skills"}`;

        return (
            // Project List Application Container
            <div
                id="ProjectList_App"
                className="Global_Application_Setting"
                ref={appRef}
            >
                {/* Title */}
                <div className="ProjectList_Title">
                    <div className="ProjectList_Title_Name">
                        <p>[ {PROJECT_LIST_APP.name} ]</p>
                    </div>
                    <div className="ProjectList_Title_Action">
                        <FaWindowMinimize className="action_minimize" onClick={onClick_Minimize} alt="Minimize" />
                        <MdFullscreen className="action_maximize" onClick={onClick_Maximize} alt="Fullscreen" />
                        <FiX className="action_close" onClick={onClick_Close} alt="Close" />
                    </div>
                </div>

                {/* Display */}
                <div className="ProjectList_Display">
                    <div className="ProjectList_Toolbar">
                        <div
                            className="ProjectList_Tabs"
                            role="tablist"
                            aria-label="Project List views"
                        >
                            {TABS.map((tab) => {
                                const isSelected = activeTab === tab.id;
                                const tabSuffix = tab.id === "projects" ? "Projects" : "Skills";
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        id={`ProjectList_Tab_${tabSuffix}`}
                                        className="ProjectList_Tab"
                                        role="tab"
                                        aria-selected={isSelected}
                                        aria-controls={`ProjectList_Panel_${tabSuffix}`}
                                        tabIndex={isSelected ? 0 : -1}
                                        ref={tabRefs[tab.id]}
                                        onClick={() => setActiveTab(tab.id)}
                                        onKeyDown={(event) => handleTabKeyDown(event, tab.id)}
                                    >
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="ProjectList_Toolbar_Controls">
                            {source && (
                                <span className="ProjectList_Source" data-source={source}>
                                    [ {source} ]
                                </span>
                            )}
                            <button
                                type="button"
                                className="ProjectList_Refresh"
                                onClick={() => setReloadToken((token) => token + 1)}
                                disabled={isLoading}
                            >
                                Refresh
                            </button>
                        </div>
                    </div>

                    <section
                        id="ProjectList_Panel_Projects"
                        className="ProjectList_Panel"
                        role="tabpanel"
                        aria-labelledby="ProjectList_Tab_Projects"
                        hidden={activeTab !== "projects"}
                    >
                            <div
                                className="ProjectList_Scroll"
                                role="region"
                                aria-label="GitHub projects"
                                tabIndex={0}
                            >
                                <p className="ProjectList_Summary">
                                    {isLoading && projects.length === 0
                                        ? "[ loading ]"
                                        : `${projectCountLabel} · ${skillCountLabel}`}
                                </p>

                                {isLoading && projects.length === 0 ? (
                                    <p className="ProjectList_Status">Loading projects...</p>
                                ) : projects.length === 0 ? (
                                    <p className="ProjectList_Status">No projects available.</p>
                                ) : (
                                    <div className="ProjectList_Projects_Grid">
                                        {projects.map((project) => {
                                            const githubUrl = toExternalUrl(project.url);
                                            const homepage = toExternalUrl(project.homepage);
                                            return (
                                                <article
                                                    key={project.name}
                                                    className="ProjectList_Project_Card"
                                                    data-project={project.name}
                                                >
                                                    <header className="ProjectList_Project_Header">
                                                        <h3 className="ProjectList_Project_Heading">{project.name}</h3>
                                                        {project.isPrivate && (
                                                            <span className="ProjectList_Badge" data-kind="private">private</span>
                                                        )}
                                                    </header>

                                                    <p className="ProjectList_Project_Description">{project.description}</p>

                                                    {project.topics.length > 0 && (
                                                        <ul className="ProjectList_Topic_List" aria-label={`Topics for ${project.name}`}>
                                                            {project.topics.map((topic) => (
                                                                <li key={topic} className="ProjectList_Topic">{topic}</li>
                                                            ))}
                                                        </ul>
                                                    )}

                                                    <ul className="ProjectList_Language_List" aria-label={`Languages in ${project.name}`}>
                                                        {project.languages.map((language) => (
                                                            <li
                                                                key={language.name}
                                                                className="ProjectList_Language_Item"
                                                                data-language={language.name}
                                                            >
                                                                <span className="ProjectList_Language_Label">{language.name}</span>
                                                                <span className="ProjectList_Language_Share">{formatPercent(language.share)}</span>
                                                            </li>
                                                        ))}
                                                    </ul>

                                                    <dl className="ProjectList_Project_Meta">
                                                        <div className="ProjectList_Meta_Item">
                                                            <dt className="ProjectList_Meta_Label">Stars</dt>
                                                            <dd className="ProjectList_Meta_Value">{project.stars}</dd>
                                                        </div>
                                                        <div className="ProjectList_Meta_Item">
                                                            <dt className="ProjectList_Meta_Label">Updated</dt>
                                                            <dd className="ProjectList_Meta_Value">{formatUpdated(project.updatedAt)}</dd>
                                                        </div>
                                                    </dl>

                                                    <div className="ProjectList_Project_Links">
                                                        {githubUrl && (
                                                            <a
                                                                className="ProjectList_Link"
                                                                data-link="github"
                                                                href={githubUrl}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                            >
                                                                GitHub
                                                            </a>
                                                        )}
                                                        {homepage && (
                                                            <a
                                                                className="ProjectList_Link"
                                                                data-link="homepage"
                                                                href={homepage}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                            >
                                                                Live site
                                                            </a>
                                                        )}
                                                    </div>
                                                </article>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                    </section>

                    <section
                        id="ProjectList_Panel_Skills"
                        className="ProjectList_Panel"
                        role="tabpanel"
                        aria-labelledby="ProjectList_Tab_Skills"
                        hidden={activeTab !== "skills"}
                    >
                            <div
                                className="ProjectList_Scroll"
                                role="region"
                                aria-label="Project skills"
                                tabIndex={0}
                            >
                                <p className="ProjectList_Summary">
                                    {isLoading && projects.length === 0
                                        ? "[ loading ]"
                                        : `${skillCountLabel} across ${projectCountLabel}`}
                                </p>

                                {isLoading && projects.length === 0 ? (
                                    <p className="ProjectList_Status">Loading skills...</p>
                                ) : skillList.length === 0 ? (
                                    <p className="ProjectList_Status">No skills available.</p>
                                ) : (
                                    <ol className="ProjectList_Skill_List">
                                        {skillList.map((skill) => (
                                            <li
                                                key={skill.name}
                                                className="ProjectList_Skill_Item"
                                                data-skill={skill.name}
                                            >
                                                <div className="ProjectList_Skill_Header">
                                                    <span className="ProjectList_Skill_Label">{skill.name}</span>
                                                    <span className="ProjectList_Skill_Stat">
                                                        {skill.projects.length} {skill.projects.length === 1 ? "project" : "projects"} · {formatPercent(skill.share)}
                                                    </span>
                                                </div>
                                                <div className="ProjectList_Skill_Bar" aria-hidden="true">
                                                    <span
                                                        className="ProjectList_Skill_Bar_Fill"
                                                        style={{ width: `${Math.max(skill.share, 0.5)}%` }}
                                                    />
                                                </div>
                                                <p className="ProjectList_Skill_Projects">{skill.projects.join(" · ")}</p>
                                            </li>
                                        ))}
                                    </ol>
                                )}
                            </div>
                    </section>
                </div>
            </div>
        );
    }
);
