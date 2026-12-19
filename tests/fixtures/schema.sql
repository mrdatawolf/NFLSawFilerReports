CREATE TABLE "Comment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" TEXT,
    "updatedAt" TEXT,
    "formType" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "parentId" TEXT
);
CREATE TABLE "Form" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "userId" TEXT NOT NULL, "updatedAt" TEXT,
    CONSTRAINT "Form_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "Saw" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sawNumber" TEXT NOT NULL,
    "dateAdded" TEXT NOT NULL,
    "dateRemoved" TEXT NOT NULL
, "lastServiceDate" TEXT, "createdAt" TEXT, "updatedAt" TEXT, "sawLength" TEXT);
CREATE TABLE "SawChangeHorizontal" (
    "commentName" TEXT,
    "commentId" TEXT,
    "timeOn" TEXT NOT NULL,
    "timeOff" TEXT NOT NULL,
    "benchman" TEXT NOT NULL,
    "fitter" TEXT NOT NULL,
    "extraComment" TEXT NOT NULL,
    "deviation" TEXT NOT NULL,
    "position" TEXT,
    "changedEarly" BOOLEAN DEFAULT false,
    "sawId" TEXT NOT NULL,
    "formId" TEXT NOT NULL PRIMARY KEY, "createdAt" TEXT, "updatedAt" TEXT,
    CONSTRAINT "SawChangeHorizontal_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SawChangeHorizontal_sawId_fkey" FOREIGN KEY ("sawId") REFERENCES "Saw" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "SawChangeVertical" (
    "commentName" TEXT,
    "commentId" TEXT,
    "timeOn" TEXT NOT NULL,
    "timeOff" TEXT NOT NULL,
    "extraComment" TEXT NOT NULL,
    "deviation" TEXT NOT NULL,
    "changedEarly" BOOLEAN DEFAULT false,
    "position" TEXT,
    "formId" TEXT NOT NULL PRIMARY KEY,
    "sawId" TEXT NOT NULL, "createdAt" TEXT, "updatedAt" TEXT,
    CONSTRAINT "SawChangeVertical_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SawChangeVertical_sawId_fkey" FOREIGN KEY ("sawId") REFERENCES "Saw" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "SideGrinding" (
    "createdAt" TEXT NOT NULL,
    "updatedAt" TEXT,
    "formId" TEXT NOT NULL,
    "filer" TEXT NOT NULL,
    "sawId" TEXT NOT NULL,
    "kerf" TEXT NOT NULL,
    "sideClearanceLeft" TEXT NOT NULL,
    "sideClearanceRight" TEXT NOT NULL,
    CONSTRAINT "SideGrinding_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SideGrinding_sawId_fkey" FOREIGN KEY ("sawId") REFERENCES "Saw" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "User" (
    "createdAt" TEXT,
    "updatedAt" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "initials" TEXT NOT NULL,
    "pin" TEXT NOT NULL,
    "sawIDs" TEXT,
    "roleId" TEXT NOT NULL,
    CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SideGrinding_formId_key" ON "SideGrinding"("formId");
