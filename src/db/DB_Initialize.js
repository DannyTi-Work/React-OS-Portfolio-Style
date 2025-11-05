import Note_DB_Control from "./Note_DB/Note_DB_Controller.js"

const DB_NAME = "DannyOS_DB"
const DB_OBJECT_STORE = "TestUser"
const DB_VERSION = 1;

/**
 * * Hey future Danny, remember this when creating a database:
 * *    - Controlling database should be in a `function` method not `const` variable
 * 
 * * Tutorial about IndexedDB and basic CRUD function
 * * https://dev.to/softheartengineer/how-to-use-indexeddb-guide-on-complete-crud-operations-1ogl
 */

/**
* TODO: IndexedBD Initialize, check if browser support IndexedDB
*/

export default function DB_Initialize() {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    /**
    * The `onupgradeneeded` event fired when:
    *      - Open database for the first time.
    *      - When open it with a higher version number than the current one.
    * 
    * Good for initialize database, change database scheme
    *      - Define object stores
    *      - Indexes
    *      - Structure
    * 
    * If database is empty or version of the database change,
    * this `onupgradeneeded` function will fire
    */
    request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // Get object store
        let storeNames = Array.from(db.objectStoreNames)
        if (!storeNames.includes(DB_OBJECT_STORE)) {
            db.createObjectStore(DB_OBJECT_STORE, {
                keyPath: "id",
                autoIncrement: true
            });
        }
    }

    /**
    * If request send on success,
    * will send success log to console
    * 
    * TODO: Success Toast Notification
    */
    request.onsuccess = (event) => {
        const db = event.target.result;
        console.group("Database successfully supported and intialized")
        console.log(db)
        console.groupEnd();
    }

    /**
    * If request send but return on an error,
    * this will send error log to console
    * 
    * This is also convenience for the "Toast Notification" part
    * TODO: Failed Toast Notification
    */
    request.onerror = (event) => {
        const db = event.target.result;
        console.group("Database is unsupported");
        console.error(db.onerror)
        console.groupEnd()
    }

    addData("John Doe", "thanhan1100@gmail.com")
}

function addData(name, email) {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onsuccess = (event) => {
        const db = event.target.result;
        const tx = db.transaction(DB_OBJECT_STORE, "readwrite");
        const objStore = tx.objectStore(DB_OBJECT_STORE);

        const testUser = { name, email }
        const addRequest = objStore.add(testUser)

        addRequest.onsuccess = () => {
            console.group(`Successfully Added User`)
            console.log({ ...testUser })
            console.groupEnd()
        }

        addRequest.onerror = (event) => {
            console.group(`Error Adding User: `)
            console.error(event.target.errorCode)
            console.groupEnd()
        }
    }
}

function getData(id) {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onsuccess = (event) => {
        const db = event.target.result;
        const tx = db.transaction(DB_NAME, "readwrite")
        const objStore = tx.objectStore(DB_OBJECT_STORE)

        const getRequest = objStore.get(id)
    }
}