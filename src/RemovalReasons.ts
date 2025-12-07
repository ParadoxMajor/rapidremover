import { Devvit, type FormField, Post, Comment, RedditAPIClient, SettingScope, SubredditData, SubredditInfo, SubredditRulesWidget } from "@devvit/public-api";
import { checkForModPerms , getAuthorBreakdown , MAX_COMMENT_CHARACTER_COUNT } from "./RedditUtils.js";
import { getDefaultPostRemovalReasonDelivery, getDefaultCommentRemovalReasonDelivery, getDefaultLockRemovedPost, getDefaultLockRemovedComment , getDefaultLockRemovalComment } from "./Preferences.js";
import { getAppSettings } from "./main.js";

Devvit.configure({
  redditAPI: true,
});

/**
 * Remove With Reason (Post)
 */
Devvit.addMenuItem({
  label: "Remove With Multi-Reasons",
  location: "post",
  forUserType: "moderator",
  onPress: async (event, context) => {
    if(!await checkForModPerms(context, ['posts'])) {
        context.ui.showToast("You need 'posts' perm to remove posts.");
        return;
    }
    const subreddit = await context.reddit.getCurrentSubreddit();
    const removalReasons = await context.reddit.getSubredditRemovalReasons(subreddit.name);
    const removalReasonOptions = removalReasons.map(reason => ({
      label: reason.title,
      value: reason.id,
    }));

    if (removalReasonOptions.length === 0) {
      context.ui.showToast("No removal reasons found.");
      return;
    }
    
    const post = await context.reddit.getPostById(event.targetId);
    if(post.removedByCategory !== 'moderator') {
        post.remove();
    }

    const authorBreakdown = await getAuthorBreakdown(context, post.authorName);
    context.ui.showForm(removalReasonForm, { "post": true, "contentId" : event.targetId, "postTitleOrCommentBody" : post.title, 'authorBreakdown': authorBreakdown, "removalReasonOptions": removalReasonOptions });
  },
});

/**
 * Remove With Reason (Comment)
 */
Devvit.addMenuItem({
  label: "Remove With Multi-Reasons",
  location: "comment",
  forUserType: "moderator",
  onPress: async (event, context) => {
    if(!await checkForModPerms(context, ['posts'])) {
        context.ui.showToast("You need 'posts' perm to remove comments.");
        return;
    }
    const subreddit = await context.reddit.getCurrentSubreddit();
    const removalReasons = await context.reddit.getSubredditRemovalReasons(subreddit.name);
    const removalReasonOptions = removalReasons.map(reason => ({
      label: reason.title,
      value: reason.id,
    }));

    if (removalReasonOptions.length === 0) {
      context.ui.showToast("No removal reasons found.");
      return;
    }
    
    const comment = await context.reddit.getCommentById(event.targetId);
    //FIXME no removedByCategory for comment? How do we know if it's filtered or not?
    //if((!comment.isRemoved)) {
        comment.remove();
    //}

    const authorBreakdown = await getAuthorBreakdown(context, comment.authorName);
    context.ui.showForm(removalReasonForm, { "post": false, "contentId" : event.targetId, "postTitleOrCommentBody" : comment.body, 'authorBreakdown': authorBreakdown, "removalReasonOptions": removalReasonOptions });
  },
});

/**
 * Removal Reason Form
 */
const removalReasonForm = Devvit.createForm(
  (data) => ({
    fields: [
    {
        type: "string",
        name: "postTitleOrCommentBody",
        label: data?.post ? "Post Title" : "Comment",
        defaultValue:  (data.postTitleOrCommentBody || "") + ' (' + data.contentId + ')',
        disabled: true, // Prevents user editing
        helpText: data.authorBreakdown,
    },
    // {
    // type: "string",
    // name: "contentId",
    // label: data?.post ? "Post ID" : "Comment ID",
    // defaultValue:  data.contentId || "",
    // disabled: true // Prevents user editing
    // },
    {
        type: "group",
        name: "removalReasons",
        label: "Removal Reasons",
        fields: [
            // Dynamically add a boolean field for each removal reason
            ...(data?.removalReasonOptions || []).map((option: { label: string; value: string; }) => ({
                type: "boolean",
                name: `removalReason_${option.value}`,
                label: `${option.label}`,
                defaultValue: false,
            })),
            {
                type: "paragraph",
                name: "customReason",
                label: "Custom Reason (blank to ignore)",
                helpText: 'Supports {author}, {kind}, {link}, {url}, and {subreddit} placeholders.',
                defaultValue: '',
                lineHeight: 1,
            },
        ]
    },
    {
        name: "editTextBeforeAdding",
        label: "Edit Before Adding",
        helpText: 'Edit markdown or default delivery/locking',
        type: "boolean",
        defaultValue: false,
    },
    ],
    title: "Remove " + (data?.post ? "Post" : "Comment") + " With Reason(s)",
    acceptLabel: "Add Selected Reason(s)",
    cancelLabel: "No Reason",
  }),
  async ({ values }, context) => {
    try {
        let contentId = values.postTitleOrCommentBody.substring(values.postTitleOrCommentBody.lastIndexOf(' (')+2);
        contentId = contentId.substring(0, contentId.lastIndexOf(")"));
        const postTitleOrCommentBody = values.postTitleOrCommentBody.substring(0, values.postTitleOrCommentBody.lastIndexOf(' ('));
        // Determine if it's a post from the ID
        const isPost = (contentId as string).startsWith('t3_');

        console.log('------------------------------------------------------------------------');
        console.log("New 'Remove With Multi-Reasons' Form Submitted");
        console.log('------------------------------------------------------------------------');

        const subreddit = await context.reddit.getCurrentSubreddit();
        let post = undefined;
        let comment = undefined;
        let authorName = '';
        if(isPost) {
            post = await context.reddit.getPostById(contentId);
            authorName = post.authorName;
        }
        else {
            comment = await context.reddit.getCommentById(contentId);
            authorName = comment.authorName;
        }

        console.log('r/' + subreddit.name + (isPost ? ' Post' : ' Comment') + '(' + contentId + ')' + ' by u/' + authorName);
        console.log(postTitleOrCommentBody);
        console.log('-----------------------------\n');

        const removalReasons = await context.reddit.getSubredditRemovalReasons(subreddit.name);
        const removalReasonOptions = removalReasons.map(reason => ({
            label: reason.title,
            value: reason.id,
            message: reason.message
        }));
        
        // Collect selected removal reason IDs from form
        const selectedIds: string[] = [];
        Object.keys(values).forEach(key => {
        if (key.startsWith('removalReason_') && values[key] === true) {
            const reasonId = key.replace('removalReason_', '');
            selectedIds.push(reasonId);
        }
        });

        if(selectedIds.length == 0 && (values.customReason === undefined || values.customReason.trim() === '')) {
            console.log("User didn't select any reasons or add a custom one. Throwing error and re-opening form\n");
            context.ui.showToast('Please select at least one removal reason or enter a custom reason.');
            const authorBreakdown = await getAuthorBreakdown(context, isPost ? post?.authorName || '' : comment?.authorName || '');
            context.ui.showForm(removalReasonForm, { "post": isPost, "contentId" : contentId, "postTitleOrCommentBody" : postTitleOrCommentBody, 'authorBreakdown': authorBreakdown, "removalReasonOptions":  removalReasonOptions });
            return; // Exit without processing
        }
        
        // Look up messages for each ID
        const selectedMessages = selectedIds
        .map(id => {
            const reason = removalReasonOptions.find(option => option.value === id);
            return reason ? reason.message : null;
        })
        .filter(message => message !== null);

        console.log('Compiling ' + selectedMessages.length + ' reasons into one message');

        const subredditInfo = await context.reddit.getSubredditInfoByName(subreddit.name);
        let removalCount = selectedMessages.length;
        const customReason = values.customReason;
        if(customReason && customReason.trim() !== '') {
            removalCount++;
        }

        let finalReasonText = '';
        let removalReasonHeader = (await getAppSettings(context)).removalReasonHeader;
        if(removalReasonHeader !== undefined && removalReasonHeader !== '') {
            finalReasonText = placeholdersToText(removalReasonHeader, subredditInfo, post!, comment!, removalCount);
            finalReasonText += "\n\n---\n\n";
        }

        const removalReasonHeaderToFilter = (await getAppSettings(context)).removalReasonHeaderToFilter;
        const removalReasonFooterToFilter = (await getAppSettings(context)).removalReasonFooterToFilter;

        let reasonIndex = 0;
        for (let reasonText of selectedMessages) {
            if(reasonIndex > 0) {
                finalReasonText += "\n\n---\n\n"; // separator between multiple reasons
            }
            if(removalReasonHeaderToFilter) reasonText = reasonText.replace(removalReasonHeaderToFilter, '').trim();
            if(removalReasonFooterToFilter) reasonText = reasonText.replace(removalReasonFooterToFilter, '').trim();
            finalReasonText += '**' + (reasonIndex + 1) + '**: ' + placeholdersToText(reasonText, subredditInfo, post!, comment!, removalCount);
            reasonIndex++;
        }

        if (customReason && customReason.trim() !== '') {
            console.log('Adding in custom reason entered into form (without a saved reason ID)');
            if (reasonIndex > 0) {
                finalReasonText += "\n\n---\n\n";
            }
            finalReasonText += '**' + (reasonIndex + 1) + '**: ' + placeholdersToText(customReason, subredditInfo, post!, comment!, removalCount);
        }

        let removalReasonFooter = (await getAppSettings(context)).removalReasonFooter;
        if(removalReasonFooter !== undefined && removalReasonFooter !== '') {
            finalReasonText += "\n\n---\n\n";
            finalReasonText += placeholdersToText(removalReasonFooter, subredditInfo, post!, comment!, removalCount);
        } 

        //one more check in case we need to add a content link
        finalReasonText == placeholdersToText(finalReasonText, subredditInfo, post!, comment!, removalCount, true);

        let editBeforeAdding = values.editTextBeforeAdding;
        let charactersOverMax = 0 as number;
        const fullReasonLength = new TextEncoder().encode(finalReasonText).length;
        if(fullReasonLength > MAX_COMMENT_CHARACTER_COUNT) {
            editBeforeAdding = true;
            charactersOverMax = fullReasonLength - MAX_COMMENT_CHARACTER_COUNT;
        }
        const defaultDeliveryMethod = isPost ? await getDefaultPostRemovalReasonDelivery(context) : await getDefaultCommentRemovalReasonDelivery(context);
        const defaultLockRemovedContent = await getDefaultLockRemovedComment(context);
        const defaultLockRemovalComment = await getDefaultLockRemovalComment(context);

        console.log('defaultDeliveryMethod: ' + defaultDeliveryMethod + 
                    ", defaultLockRemovedContent: " + defaultLockRemovedContent + 
                    ", defaultLockRemovalComment: " + defaultLockRemovalComment);

        if (editBeforeAdding) {
            console.log(charactersOverMax === 0 ? 'User opted to edit before submitting' : 'Final removal reasons too large (' + values.editTextBeforeAdding.length + ' characters), so opening edit form to shorten');
            // Show the edit form and wait for user input
            context.ui.showForm(editForm, {"post": isPost, "contentId": contentId, "postTitleOrCommentBody": postTitleOrCommentBody, 
                                'deliveryMethod': defaultDeliveryMethod, 'lockRemovedContent': defaultLockRemovedContent, 'lockRemovalComment': defaultLockRemovalComment, selectedIds, removalCount, finalReasonText, charactersOverMax});
        }
        else {
            console.log('Adding final removal reason(s)');
            await addRemovalReason(post!, comment!, defaultDeliveryMethod, defaultLockRemovedContent, defaultLockRemovalComment, selectedIds, removalCount, finalReasonText, context);
        }
    }
    catch (error) {
        console.error('Error adding removal reason(s):', error, '\nCaller stack:\n', new Error().stack?.split('\n').slice(1,5).join('\n'));
        context.ui.showToast('Error adding removal reason(s) (' + error + ')');
        throw error;
    }
  }
);

/**
 * Edit Full Text Form
 */
const editForm = Devvit.createForm(
  (data) => ({
    fields: [
    {
        name: "editedReasonText",
        label: "Edit Removal Reason Text",
        type: "paragraph",
        helpText: (data.charactersOverMax > 0 ? '⛔️ Max characters reached ( ' + (MAX_COMMENT_CHARACTER_COUNT + data.charactersOverMax) + ' / ' + MAX_COMMENT_CHARACTER_COUNT + ')' : ''),
        defaultValue: data.finalReasonText,
        lineHeight: 10, // Controls the visual height of the field
        required: true,
    },
    {
        name: "deliveryMethod",
        label: "Delivery Method",
        type: "select",
        helpText: 'Default can set globally in the app settings, or by mod in ClickerQuicker Preferences',
        options: [
        { label: 'Comment', value: 'comment' },
        { label: 'Modmail', value: 'modmail' },
        ],
        defaultValue: [data.deliveryMethod],
    },
    {
        //FIXME not displaying correct states
        type: 'boolean',
        name: 'lockRemovedContent',
        label: 'Lock Removed ' + (data?.post ? 'Post' : 'Comment'),
        helpText: "Lock " + (data?.post ? "post" : "comment"),
        defaultValue: data.lockRemovedContent,
    },
    {
        type: 'boolean',
        name: 'lockRemovalComment',
        label: 'Lock Removal Reason',
        helpText: "Lock removal reason (if comment delivery)",
        defaultValue: data.lockRemovalComment,
    },
    {
        type: "string",
        name: "postTitleOrCommentBody",
        label: data?.post ? "Post Title" : "Comment",
        defaultValue:  (data.postTitleOrCommentBody || "") + ' (' + data.contentId + ')',
        disabled: true // Prevents user editing
    },
    // {
    //     type: "string",
    //     name: "contentId",
    //     label: data?.post ? "Post ID" : "Comment ID",
    //     defaultValue:  data.contentId || "", 
    //     disabled: true // Prevents user editing
    // },
    {
        type: "string",
        name: "selectedIds",
        label: "Selected IDs",
        defaultValue:  JSON.stringify(data.selectedIds),
        disabled: true // Prevents user editing
    },
    {
        type: "string",
        name: "removalCount",
        label: "Removal Count",
        defaultValue:  data.removalCount,
        disabled: true // Prevents user editing
    },
    ],
    title: "Edit Removal Reason" + (data.charactersOverMax > 0 ? ' ⛔️ (Over Max Characters)' : ''),
    acceptLabel: "Save And Add",
    cancelLabel: "Cancel And Use No Reasons",
  }),
  // The onSubmit handler for the edit form
  async ({ values }, context) => {
    try {
        console.log('\t------------------------------------------------------------------------');
        console.log("\tNew Edit Removal Reason Text' Form Submitted");
        console.log('\t------------------------------------------------------------------------');

        let contentId = values.postTitleOrCommentBody.substring(values.postTitleOrCommentBody.lastIndexOf(' (')+2);
        contentId = contentId.substring(0, contentId.lastIndexOf(")"));

        // Determine if it's a post from the ID
        const isPost = (contentId as string).startsWith('t3_');
        let post = undefined;
        let comment = undefined;
        if(isPost) {
            post = await context.reddit.getPostById(contentId);
        }
        else {
            comment = await context.reddit.getCommentById(contentId);
        }
        
        const subredditInfo = await context.reddit.getSubredditInfoByName(context.subredditName || '');
        const editedFinalText = placeholdersToText(values.editedReasonText, subredditInfo, post!, comment!, values.removalCount, true);
        const editedTextLength = new TextEncoder().encode(editedFinalText).length;
        if(editedTextLength > MAX_COMMENT_CHARACTER_COUNT) {
            console.log('Final removal reasons too large (' + editedTextLength + ' characters), so opening edit form again to shorten');
            // Show the edit form and wait for user input
            context.ui.showForm(editForm, {"post": isPost, "contentId": contentId, "postTitleOrCommentBody": values.postTitleOrCommentBody, 
                                'deliveryMethod': values.deliveryMethod, 'lockRemovedContent': values.lockRemovedContent, 'lockRemovalComment': values.lockRemovalComment, 'selectedIds': values.selectedIds, 'removalCount': values.removalCount, 'finalReasonText': editedFinalText, 'charactersOverMax': editedTextLength - MAX_COMMENT_CHARACTER_COUNT});
            return;
        }
        console.log('\tAdding final removal reasons');
        await addRemovalReason(post!, comment!, values.deliveryMethod[0], values.lockRemovedContent, values.lockRemovalComment, JSON.parse(values.selectedIds), values.removalCount, values.editedReasonText, context);
    }
    catch (error) {
        console.error('Error adding removal reason(s):', error, '\nCaller stack:\n', new Error().stack?.split('\n').slice(1,5).join('\n'));
        context.ui.showToast('Error adding removal reason(s) (' + error + ')');
        throw error;
    }
  }
);

function placeholdersToText(reasonText : string, subredditInfo : SubredditInfo, post : Post, comment : Comment, reasonCount: number, checkForContentUrl: boolean = false) : string {
    //ClickerQuicker Placeholders

    let postId = post ? post.id.split('_')[1] : comment.postId.split('_')[1];
    let commentId = comment ? comment.id.split('_')[1] : '';

    const linkUrl = post
        ? `https://www.reddit.com/r/${subredditInfo.name}/comments/${postId}`
        : `https://www.reddit.com/r/${subredditInfo.name}/comments/${postId}/comment/${commentId}?context=3`;

    reasonText = reasonText.replace('{count} reason(s)', reasonCount.toString() + ' reason' + (reasonCount > 1 ? 's' : ''));
    reasonText = reasonText.replace('{count}', reasonCount.toString());
    reasonText = reasonText.replace('{kind}', post ? "post" : "comment");
    reasonText = reasonText.replace('{author}', post? post.authorName : comment.authorName);
    reasonText = reasonText.replace('{url}', linkUrl);
    reasonText = reasonText.replace('{link}', post ? post.url : comment.url);
    reasonText = reasonText.replace('{subreddit}', subredditInfo.name || '');

    //Reddit Saved Response Macros
    reasonText = reasonText.replace('{community_name}', subredditInfo.name || '');
    reasonText = reasonText.replace('{community_link}', 'r/' + (post ? post.subredditName : comment.subredditName));
    reasonText = reasonText.replace('{community_description}', subredditInfo.description?.markdown?.toString() || '');
    reasonText = reasonText.replace('{community_rules_url}', 'https://www.reddit.com/r/' + subredditInfo.name || '' + '/about/rules');
    reasonText = reasonText.replace('{content_type}', post ? "post" : "comment");
    reasonText = reasonText.replace('{content_title}', post ? post.title :'');
    reasonText = reasonText.replace('{content_body}', post ? post.body || '' : comment.body);
    reasonText = reasonText.replace('{content_link}', linkUrl);
    let contentDomain = '';
    try {
        const url = new URL(post ? post.url : comment.url);
        contentDomain = url.hostname;
    } catch (error) {
    }
    reasonText = reasonText.replace('{content_domain}', contentDomain);

    //FIXME if they ever add linked community rule to the API, use that instead. For now, just direct them to the rules
    reasonText = reasonText.replace('{linked_community_rule}', '[Please review the rules](https://www.reddit.com/r/' + (subredditInfo.name || '') + '/about/rules)');

    if (reasonText.includes('{community_rule')) {
        // Replace each placeholder and capture the number
        reasonText = reasonText.replace(/\{community_rule_(\d+)\}/g, (_, numStr) => {
            const num = Number(numStr); // parsed number
            // You can use `num` to select a rule or create dynamic text
            return `[Rule #${num}](https://www.reddit.com/r/${subredditInfo.name || ''}/about/rules)`;
        });
    }

    if(checkForContentUrl && !reasonText.includes(linkUrl)) {
        reasonText += '\n\n---\n\n['+  (post ? 'Post' : 'Comment') +' Link](' + linkUrl + ")";
    }

    return reasonText;
}

async function addRemovalReason(post: Post, comment: Comment, deliveryMethod: string, lockRemovedContent: boolean, lockRemovalComment: boolean, selectedIds: string[], removalCount: number, finalReasonText: string, context: Devvit.Context) { 
    const isPost = post !== undefined;
    
    try {
        if(!deliveryMethod) {
            deliveryMethod = isPost ? await getDefaultPostRemovalReasonDelivery(context) as string : await getDefaultCommentRemovalReasonDelivery(context) as string;
            console.log('deliveryMethod wasn\'t defined so set to default again: ' + deliveryMethod);
        }
        const lockRemovedContentBoolean = Boolean(lockRemovedContent ? lockRemovedContent : (isPost ? await getDefaultLockRemovedPost(context) : await getDefaultLockRemovedComment(context)));
        const lockRemovalCommentBoolean = Boolean(lockRemovalComment ? lockRemovalComment : await getDefaultLockRemovalComment(context));

        for (const reasonId of selectedIds) {
            if(isPost) {
                await post.addRemovalNote({
                modNote: 'u/' + await context.reddit.getCurrentUsername(),
                reasonId: reasonId
                });
            }
            else { //comment
                await comment.addRemovalNote({
                modNote: 'u/' + await context.reddit.getCurrentUsername(),
                reasonId: reasonId
                });
            }
        }

        if(deliveryMethod === 'modmail') {
            const modmail = await context.reddit.modMail.createConversation({
                subredditName: context.subredditName || '',
                subject: 'Your ' + (isPost ? 'post' : 'comment') + ' has been removed in r/' + context.subredditName,
                body: finalReasonText,
                to: isPost ? post.authorName : comment.authorName,
            });
            await context.reddit.modMail.archiveConversation(modmail.conversation.id || '');
        }
        else { //comment
            let commentToAdd = undefined;
            if(post) {

                if(lockRemovedContentBoolean) {
                    await post.lock();
                }
                commentToAdd = await post.addComment({text: finalReasonText, runAs: "APP"});
            }
            else {
                if(lockRemovedContentBoolean) {
                    await comment.lock();
                }
                commentToAdd = await comment.reply({text: finalReasonText, runAs: "APP"});
            }
            await commentToAdd.distinguish(true); 
            if(lockRemovalCommentBoolean) {
                await commentToAdd.lock();
            }
        }
        context.ui.showToast({text: "Added " + removalCount + " removal reason" + (removalCount == 1 ? "" : "s") + " via " + deliveryMethod, appearance: 'success'});
    }
    catch(error) {
        console.error('Error adding removal reason(s):', error, '\nCaller stack:\n', new Error().stack?.split('\n').slice(1,5).join('\n'));
        context.ui.showToast('Error adding removal reason(s) (' + error + ')');
        throw error;
    }
}

//only ever used for setting up a test subreddit's removal reasons
const HEADER = "⚠️ {community_name} Moderation Notice\n\n";
const FOOTER = "\n\nPlease review the rules: {community_rules_url}";

const REMOVAL_REASONS = [
    {
        title: "Spam or Self-Promotion",
        description: "Your {content_type} \"{content_title}\" appears to be spam or promotional content, which is not allowed. {linked_community_rule}"
    },
    {
        title: "Hate Speech / Harassment",
        description: "This {content_type} violates our policies against hate speech or harassment. Please review {community_rules_url}."
    },
    {
        title: "Off-Topic",
        description: "Your {content_type} \"{content_title}\" does not relate to {community_name}'s topic. Consider posting elsewhere."
    },
    {
        title: "Low Effort",
        description: "This {content_type} lacks effort or context. Posts should contribute meaningfully to {community_name}."
    },
    {
        title: "Duplicate Content",
        description: "This content has been posted previously. Duplicate submissions clutter the subreddit."
    },
    {
        title: "Rule 1 Violation",
        description: "{community_rule_1} was violated in your {content_type} \"{content_title}\"."
    },
    {
        title: "Rule 2 Violation",
        description: "{community_rule_2} applies to your recent {content_type}. {linked_community_rule}"
    },
    {
        title: "Rule 3 Violation",
        description: "{community_rule_3} was not followed in this submission. See {community_rules_url}."
    },
    {
        title: "Inappropriate Content",
        description: "Your {content_type} contains inappropriate content and cannot remain on {community_name}."
    },
    {
        title: "Low Quality",
        description: "Content does not meet the quality standards of {community_name}. Please improve and resubmit."
    },
    {
        title: "NSFW / Adult Content",
        description: "Your {content_type} was removed due to adult or NSFW content. Only allowed if properly tagged."
    },
    {
        title: "Misleading Title",
        description: "The title of your {content_type} \"{content_title}\" is misleading or clickbait."
    },
    {
        title: "Offensive Material",
        description: "Offensive material is not allowed. This {content_type} has been removed."
    },
    {
        title: "Unauthorized Giveaway",
        description: "This post appears to be an unauthorized giveaway or contest. Refer to {community_rules_url}."
    },
    {
        title: "External Link Only",
        description: "Posts consisting solely of external links are discouraged. Add context or remove the link."
    },
    {
        title: "Personal Information",
        description: "This {content_type} shares personal information, violating privacy rules."
    },
    {
        title: "Spoilers / NSFW Tag Missing",
        description: "Your {content_type} contains spoilers or NSFW material without proper tags."
    },
    {
        title: "Advertising / Marketing",
        description: "Content promoting products or services is not allowed without moderator approval."
    },
    {
        title: "Low Effort Comment",
        description: "Comments should be constructive. This comment did not meet the minimum effort requirement."
    },
    {
        title: "Rule 4 Violation",
        description: "{community_rule_4} has been violated. Please follow the rules."
    },
    {
        title: "Rule 5 Violation",
        description: "{community_rule_5} was not followed in this submission."
    },
    {
        title: "Rule 6 Violation",
        description: "{community_rule_6} applies here. See {community_rules_url}."
    },
    {
        title: "Rule 7 Violation",
        description: "This content violates {community_rule_7}. {linked_community_rule}"
    },
    {
        title: "Rule 8 Violation",
        description: "{community_rule_8} was not respected in your submission."
    },
    {
        title: "Rule 9 Violation",
        description: "Your {content_type} violates {community_rule_9}. Please review the rules."
    },
    {
        title: "Rule 10 Violation",
        description: "{community_rule_10} applies to this content."
    },
    {
        title: "Rule 11 Violation",
        description: "{community_rule_11} was not followed."
    },
    {
        title: "Rule 12 Violation",
        description: "{community_rule_12} may have been broken. Check {community_rules_url}."
    },
    {
        title: "Rule 13 Violation",
        description: "{community_rule_13} violation detected."
    },
    {
        title: "Rule 14 Violation",
        description: "{community_rule_14} applies here."
    },
    {
        title: "Rule 15 Violation",
        description: "{community_rule_15} has been violated in your post."
    },
    {
        title: "General Reminder",
        description: "This is a friendly reminder that all content should follow {community_name}'s rules."
    },
    {
        title: "Temporary Removal",
        description: "This {content_type} was removed temporarily for moderation review."
    },
    {
        title: "Moderator Discretion",
        description: "Removed at moderator discretion. Check {community_rules_url} for guidance."
    },
    {
        title: "Other Violation",
        description: "This content violated one or more rules. See {community_rules_url} for details."
    },
];

export async function addBulkRemovalReasons(context: Devvit.Context): Promise<void> {
    try {
        console.log(`[INFO] Adding ${REMOVAL_REASONS.length} removal reasons to r/${context.subredditName}...`);

        for (const reason of REMOVAL_REASONS) {
            const fullMessage = `${HEADER}${reason.description}${FOOTER}`;
            try {
                await context.reddit.addSubredditRemovalReason(context.subredditName || '', {
                    title: reason.title,
                    message: fullMessage, // <-- changed from `text` to `message`
                });
                console.log(`[SUCCESS] Added reason: "${reason.title}"`);
            } catch (err) {
                console.error(`[ERROR] Could not add reason "${reason.title}":`, err);
            }
        }

        console.log('[INFO] Done adding bulk removal reasons.');
    }
    catch(error) {
        context.ui.showToast('Error adding bulk removal reasons: ' + error);
        console.log('Error adding bulk removal reasons: ' + error);
    }
}