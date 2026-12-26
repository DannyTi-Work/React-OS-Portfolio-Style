import React, { useEffect, useRef, useState } from "react";
import { useOS } from "../../context/OSContext.jsx";
import "./Taskbar.css";

const DannyOS_SVG = "./Assets/SVG/OS_Icon.svg";

const Taskbar = () => {
    const { applications, openAppIds, focusedAppId, activateApp } = useOS();
    const [dateTime, setDateTime] = useState(new Date());
    const [isStartMenuOpen, setIsStartMenuOpen] = useState(false);
    const startButtonRef = useRef(null);
    const startMenuRef = useRef(null);

    useEffect(() => {
        const timer = setInterval(() => {
            setDateTime(new Date());
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    // Close the Start menu on outside click or Escape
    useEffect(() => {
        if (!isStartMenuOpen) return undefined;

        const handleMouseDown = (event) => {
            if (startMenuRef.current?.contains(event.target)) return;
            if (startButtonRef.current?.contains(event.target)) return;
            setIsStartMenuOpen(false);
        };
        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setIsStartMenuOpen(false);
            }
        };

        document.addEventListener("mousedown", handleMouseDown, true);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleMouseDown, true);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isStartMenuOpen]);

    const formatDateTime = (value) => {
        const date = value.toLocaleDateString("en-GB");
        const time = value.toLocaleTimeString("en-GB");
        return [date, time];
    };

    const [date, time] = formatDateTime(dateTime);

    const handleSelectAppFromStartMenu = (appId) => {
        activateApp(appId);
        setIsStartMenuOpen(false);
    };

    return (
        <div id="Taskbar_Setting" className="Taskbar_Container">

            {/* Start button + logo */}
            <button
                type="button"
                className="Taskbar_Logo_Container Taskbar_Start_Button"
                ref={startButtonRef}
                onClick={() => setIsStartMenuOpen((isOpen) => !isOpen)}
                aria-haspopup="menu"
                aria-expanded={isStartMenuOpen}
                aria-label="Start menu"
            >
                <span className="Taskbar_Logo_Display">
                    <img src={DannyOS_SVG} alt="" />
                </span>
                <span className="Taskbar_Brand_Name">DANNY'S OS</span>
            </button>

            {isStartMenuOpen && (
                <div
                    className="Taskbar_Start_Menu"
                    ref={startMenuRef}
                    role="menu"
                    aria-label="Start menu"
                >
                    <p className="Taskbar_Start_Menu_Heading">[ Applications ]</p>
                    <ul className="Taskbar_Start_Menu_List">
                        {applications.map((application) => (
                            <li key={application.id}>
                                <button
                                    type="button"
                                    className="Taskbar_Start_Menu_Item"
                                    role="menuitem"
                                    data-app-id={application.id}
                                    onClick={() => handleSelectAppFromStartMenu(application.id)}
                                >
                                    <img src={application.icon} alt="" />
                                    <span>{application.name}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Opened applications */}
            <div className="Taskbar_Applications" aria-label="Opened applications">
                {openAppIds.length === 0 ? (
                    <span className="Taskbar_Applications_Empty">No open applications</span>
                ) : (
                    openAppIds.map((appId) => {
                        const application = applications.find((item) => item.id === appId);
                        if (!application) return null;
                        const isFocused = focusedAppId === appId;

                        return (
                            <button
                                key={appId}
                                type="button"
                                className={`Taskbar_Application_Entry${isFocused ? " Taskbar_Application_Entry_Active" : ""}`}
                                data-app-id={appId}
                                aria-pressed={isFocused}
                                onClick={() => activateApp(appId)}
                            >
                                <img src={application.icon} alt="" />
                                <span>{application.name}</span>
                            </button>
                        );
                    })
                )}
            </div>

            {/* Date and Time */}
            <div className="Taskbar_DateTime_Container">
                <div>{time}</div>
                <div>{date}</div>
            </div>
        </div>
    );
};

export default Taskbar;
