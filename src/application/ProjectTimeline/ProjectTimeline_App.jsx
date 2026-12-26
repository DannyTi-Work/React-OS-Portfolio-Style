import React, { forwardRef, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { FiX } from "react-icons/fi";
import { FaWindowMinimize } from "react-icons/fa6";
import { MdFullscreen } from "react-icons/md";

import { loadTimelinePage } from "./timelineData.js";
import { APPLICATIONS } from "../applications.js";
import { formatDateTimeLabel } from "../../util/formatDateTime.js";
import "./ProjectTimeline.css";

const PROJECT_TIMELINE_APP = APPLICATIONS.find((application) => application.id === "ProjectTimeline");

export const ProjectTimeline_Executable = forwardRef(({ onClick_Open }, iconRef) => {
    return (
        // Project Timeline Executable
        <div
            id="ProjectTimeline_Executable"
            className="Global_Executable_Setting"
            ref={iconRef}
            onDoubleClick={onClick_Open}
        >
            <div id="ProjectTimeline_ImageIcon">
                <img src={PROJECT_TIMELINE_APP.icon} alt="Project Timeline Icon" />
            </div>
            <p>{PROJECT_TIMELINE_APP.name}</p>
        </div>
    );
});

export const ProjectTimeline_App = forwardRef(
    ({ onClick_Close, onClick_Minimize, onClick_Maximize }, appRef) => {
        const [requestedPage, setRequestedPage] = useState(1);
        const [timeline, setTimeline] = useState({
            status: "loading",
            readme: "",
            commits: [],
            currentPage: 1,
            totalPages: 1,
            source: null,
        });

        useEffect(() => {
            let cancelled = false;
            setTimeline((previous) => ({ ...previous, status: "loading" }));

            loadTimelinePage(requestedPage).then((result) => {
                if (cancelled) return;
                setTimeline({ status: "ready", ...result });
            });

            return () => {
                cancelled = true;
            };
        }, [requestedPage]);

        const isLoading = timeline.status === "loading";
        const canGoPrevious = timeline.currentPage > 1 && !isLoading;
        const canGoNext = timeline.currentPage < timeline.totalPages && !isLoading;

        return (
            // Project Timeline Application Container
            <div
                id="ProjectTimeline_App"
                className="Global_Application_Setting"
                ref={appRef}
            >
                {/* Title */}
                <div className="ProjectTimeline_Title">
                    <div className="ProjectTimeline_Title_Name">
                        <p>[ {PROJECT_TIMELINE_APP.name} ]</p>
                    </div>
                    <div className="ProjectTimeline_Title_Action">
                        <FaWindowMinimize className="action_minimize" onClick={onClick_Minimize} alt="Minimize" />
                        <MdFullscreen className="action_maximize" onClick={onClick_Maximize} alt="Fullscreen" />
                        <FiX className="action_close" onClick={onClick_Close} alt="Close" />
                    </div>
                </div>

                {/* Display */}
                <div className="ProjectTimeline_Display">
                    <section className="ProjectTimeline_Pane ProjectTimeline_Roadmap">
                        <header className="ProjectTimeline_Pane_Header">
                            <h2 id="ProjectTimeline_Roadmap_Heading">[ Roadmap ]</h2>
                        </header>
                        <div
                            className="ProjectTimeline_Roadmap_Body"
                            role="region"
                            aria-labelledby="ProjectTimeline_Roadmap_Heading"
                            tabIndex={0}
                        >
                            {isLoading && !timeline.readme ? (
                                <p className="ProjectTimeline_Status">Loading roadmap...</p>
                            ) : timeline.readme ? (
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {timeline.readme}
                                </ReactMarkdown>
                            ) : (
                                <p className="ProjectTimeline_Status">Roadmap unavailable.</p>
                            )}
                        </div>
                    </section>

                    <section className="ProjectTimeline_Pane ProjectTimeline_Commits">
                        <header className="ProjectTimeline_Pane_Header">
                            <h2 id="ProjectTimeline_Commits_Heading">[ Commits ]</h2>
                            {timeline.source && (
                                <span className="ProjectTimeline_Source" data-source={timeline.source}>
                                    [ {timeline.source} ]
                                </span>
                            )}
                        </header>

                        <div
                            className="ProjectTimeline_Commits_Body"
                            role="region"
                            aria-labelledby="ProjectTimeline_Commits_Heading"
                            tabIndex={0}
                        >
                            {isLoading && timeline.commits.length === 0 ? (
                                <p className="ProjectTimeline_Status">Loading commits...</p>
                            ) : timeline.commits.length === 0 ? (
                                <p className="ProjectTimeline_Status">No commits available.</p>
                            ) : (
                                <ol className="ProjectTimeline_Commits_List">
                                    {timeline.commits.map((commit) => (
                                        <li key={commit.sha} className="ProjectTimeline_Commit_Entry">
                                            <div className="ProjectTimeline_Commit_Meta">
                                                <time className="ProjectTimeline_Commit_Date">
                                                    {formatDateTimeLabel(commit.date)}
                                                </time>
                                                <a
                                                    className="ProjectTimeline_Commit_Sha"
                                                    href={commit.url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    {commit.sha.slice(0, 7)}
                                                </a>
                                            </div>
                                            <p className="ProjectTimeline_Commit_Message">{commit.message}</p>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </div>

                        <footer className="ProjectTimeline_Pager">
                            <button
                                type="button"
                                className="ProjectTimeline_Page_Button"
                                onClick={() => setRequestedPage(Math.max(1, timeline.currentPage - 1))}
                                disabled={!canGoPrevious}
                            >
                                Prev
                            </button>
                            <span className="ProjectTimeline_Page_Indicator">
                                Page {timeline.currentPage} of {timeline.totalPages}
                            </span>
                            <button
                                type="button"
                                className="ProjectTimeline_Page_Button"
                                onClick={() => setRequestedPage(timeline.currentPage + 1)}
                                disabled={!canGoNext}
                            >
                                Next
                            </button>
                        </footer>
                    </section>
                </div>
            </div>
        );
    }
);
