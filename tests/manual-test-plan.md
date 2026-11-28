# Manual Test Plan

## Purpose

Verify visitor creation, photo validation, consent, returning visitors,
concurrent uploads, slideshow behavior, and error handling.

## Test Environment

| Item | Value |
|---|---|
| Frontend | React + Vite |
| Backend | Node.js + Express.js |
| Database | PostgreSQL |
| Browser | Chrome |
| API Testing | Postman |
| Environment | Local development |

## Test Cases

| ID | Test | Expected Result | Result |
|---|---|---|---|
| TC-001 | Create new visitor and upload valid photos | Visitor and photos created | TBD |
| TC-002 | Empty/short visitor name | Validation error | TBD |
| TC-003 | Unsupported file type | Upload rejected | TBD |
| TC-004 | Photo > 5 MB | Upload rejected | TBD |
| TC-005 | More than 5 photos | Upload rejected | TBD |
| TC-006 | Consent unchecked | Upload rejected | TBD |
| TC-007 | Returning visitor in same browser | Same visitor ID reused | TBD |
| TC-008 | Multiple slideshow photos | Photos rotate every ~5 sec | TBD |
| TC-009 | No slideshow photos | Waiting state shown | TBD |
| TC-010 | Upload while display is open | New photo appears after refresh | TBD |
| TC-011 | Concurrent visitor uploads | No filename/data collision | TBD |
| TC-012 | Invalid visitor UUID | API rejects request | TBD |
| TC-013 | Valid but nonexistent UUID | Visitor not found | TBD |
| TC-014 | Slideshow consent filtering | Only consented photos returned | TBD |
| TC-015 | Missing image file | Display handles image error | TBD |
| TC-016 | Backend restart | Display recovers after API returns | TBD |

## Results

Fill the Result column after executing each test. For failures,
record the defect, fix, and retest result.