# Intern Exam Flow - Updated

## New Flow for Interns

### 1. Login & OneDrive Link Submission
When an intern logs in, they will see a new step before entering the exam:

- **Upload Test Paper** screen appears first
- Intern must provide a OneDrive/SharePoint link where their test paper will be uploaded
- Link validation ensures it's a valid OneDrive or SharePoint URL
- Multiple ways to paste the link:
  - Direct typing in the input field
  - Clicking the 📋 button to paste from clipboard
  - Using Ctrl+V in the input field

### 2. Fullscreen Requirement
After submitting the OneDrive link:

- Intern sees confirmation that the link was recorded
- Must enter fullscreen mode to proceed with the exam
- Security warnings about exiting fullscreen

### 3. Exam Interface
Once in fullscreen mode:

- **Question Paper**: Click "View Question Paper" to see the assigned question set
- **Theory Answers**: Write theoretical answers in the left panel
- **Programming Solution**: Write code in the right panel with online compiler integration
- **OneDrive Status**: Shows the status of the OneDrive link and upload attempts

### 4. Submission & Upload
When submitting the exam:

- **Primary**: Answers are saved to Firebase database immediately
- **Secondary**: Attempts to upload to OneDrive using the provided link
- **Fallback**: If OneDrive upload fails, provides manual download options

## Key Features

### OneDrive Integration
- ✅ **Link Validation**: Ensures valid OneDrive/SharePoint URLs
- ✅ **Paste Support**: Multiple ways to paste OneDrive links
- ✅ **Upload Status**: Real-time feedback on upload progress
- ✅ **Fallback Options**: Manual download if automatic upload fails

### Question Paper Display
- ✅ **Dynamic Loading**: Shows available question sets
- ✅ **Set Selection**: Interns can choose their assigned set (1-4)
- ✅ **Embedded Viewer**: Question papers open within the exam interface
- ✅ **Fullscreen Compliance**: Maintains security requirements

### Error Handling
- ✅ **Graceful Degradation**: Exam submission works even if OneDrive fails
- ✅ **User Feedback**: Clear messages about what succeeded/failed
- ✅ **Manual Options**: Download files for manual upload if needed

## Technical Details

### State Management
- `oneDriveLinkSubmitted`: Tracks if OneDrive link was provided
- `oneDriveLinkValid`: Ensures link format is correct
- `uploadStatus`: Monitors upload progress (idle/uploading/uploaded/failed)

### API Integration
- **Firebase**: Primary storage for exam submissions
- **OneDrive API**: Optional upload endpoint (configurable via `VITE_UPLOAD_API`)
- **Fallback**: Local file generation and download if APIs fail

### Security Features
- **Fullscreen Enforcement**: Required for exam access
- **Warning System**: Tracks fullscreen violations
- **Auto-submit**: Prevents cheating through fullscreen exits

## Troubleshooting

### OneDrive Upload Fails
1. Check if `VITE_UPLOAD_API` environment variable is set
2. Verify OneDrive link permissions (should be editable)
3. Use manual download buttons as fallback
4. Check browser console for detailed error messages

### Question Paper Not Showing
1. Ensure trainer has configured exam with question sets
2. Check Firebase connection and exam configuration
3. Verify question set URLs are accessible
4. Look for error messages in the debug info panel

### General Issues
1. Check browser console for JavaScript errors
2. Verify Firebase configuration and permissions
3. Ensure all required environment variables are set
4. Check network connectivity for external APIs

## Environment Variables

```bash
# Required for OneDrive upload functionality
VITE_UPLOAD_API=https://your-api-endpoint.com/upload

# Firebase configuration (already set)
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
```

## Summary

The new intern flow provides a seamless experience where:
1. **OneDrive links are collected upfront** - ensuring upload capability
2. **Question papers are easily accessible** - within the exam interface
3. **Submissions are reliable** - with multiple fallback options
4. **User experience is improved** - clear feedback and instructions throughout

This addresses the previous issues where OneDrive uploads were failing and question papers weren't visible to interns.
