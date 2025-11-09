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

    // addData("John Doe", "thanhan1100@gmail.com")
    // readAllData()
    readDataById(1)
    updateData(1, {name: "DannyTi", email: "thanhan1100@gmail.com"})
}

/**
 * All function below is an example of the basic function CRUD.
 * Purpose of this is to demonstrate how IndexedDB work.
 */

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

function readAllData() {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onsuccess = (event) => {
        const db = event.target.result;
        const tx = db.transaction(DB_OBJECT_STORE, "readonly")
        const objStore = tx.objectStore(DB_OBJECT_STORE)

        const getRequest = objStore.getAll()

        getRequest.onsuccess = () => {
            if (getRequest.result) {
                console.group(`Fetching All User Data: `)
                console.log(getRequest.result);
                console.groupEnd();
            } else {
                console.log(`No User Data In The Database`);
            }
        }

        getRequest.onerror = (event) => {
            console.group(`Error Retriveing User Data: `)
            console.error(event.target.errorCode)
            console.groupEnd()
        }
    }
}

function readDataById(id) {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onsuccess = (event) => {
        const db = event.target.result
        const tx = db.transaction(DB_OBJECT_STORE, "readonly")
        const objStore = tx.objectStore(DB_OBJECT_STORE)

        const getRequest = objStore.get(id)

        getRequest.onsuccess = () => {
            // If the user is found...
            if (getRequest.result) {
                console.group(`User ID ${id} Found: `)
                console.log(getRequest.result)
                console.groupEnd()
            }
        }

        getRequest.onerror = (event) => {
            console.group(`Error Code: `)
            console.error(event.target.errorCode)
            console.groupEnd()
        }
    }
}

function updateData(id, updateData) {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onsuccess = (event) => {
        const db = event.target.result;
        const tx = db.transaction(DB_OBJECT_STORE, "readwrite")
        const objStore = tx.objectStore(DB_OBJECT_STORE)

        //* Get Request
        const getRequest = objStore.get(id)
        getRequest.onsuccess = (event) => {
            const data = event.target.result;
            console.group(`Before Updating User: `);
            console.log({...data});
            console.groupEnd();

            //* Update Request
            const updateRequest = objStore.put({id: id, ...updateData})
            updateRequest.onsuccess = () => {
                console.group(`After User Updated`)
                console.log({id: id, ...updateData})
                console.groupEnd()
            }

            updateRequest.onerror = (event) => {
                console.group(`Update Failed`)
                console.log(event.target.errorCode)
                console.groupEnd()
            }
        }

    }
}

function deleteData(id) {

}