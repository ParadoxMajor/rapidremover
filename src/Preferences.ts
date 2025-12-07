import { Devvit, type FormField, Post, Comment, RedditAPIClient, SettingScope, SubredditData, SubredditInfo } from "@devvit/public-api";
import { checkForModPerms, clearAllAuthorBreakdowns } from "./RedditUtils.js";
import { getAppSettings } from "./main.js";

/**
 * Post Removal Reason Delivery Method
 */
export async function setDefaultPostRemovalReasonDeliveryPref(
    context: Devvit.Context,
    value: string
  ): Promise<void> {
    await setUserPref(context, 'defaultPostRemovalReasonDelivery', value);
}

export async function getDefaultPostRemovalReasonDelivery(
    context: Devvit.Context
  ): Promise<string> {
    return await getUserPref(context, 'defaultPostRemovalReasonDelivery',(await getAppSettings(context)).defaultPostRemovalReasonDelivery);
}

/**
 * Comment Removal Reason Delivery Method
 */
export async function setDefaultCommentRemovalReasonDeliveryPref(
    context: Devvit.Context,
    value: string
  ): Promise<void> {
    await setUserPref(context, 'defaultCommentRemovalReasonDelivery', value);
}

export async function getDefaultCommentRemovalReasonDelivery(
    context: Devvit.Context
  ): Promise<string> {
    return await getUserPref(context, 'defaultCommentRemovalReasonDelivery', (await getAppSettings(context)).defaultCommentRemovalReasonDelivery);
}

/**
 * Default Lock Removed Post
 */
export async function setDefaultLockRemovedPostPref(
    context: Devvit.Context,
    value: boolean
  ): Promise<void> {
    await setUserPref(context, 'defaultLockRemovedPost', value);
}

export async function getDefaultLockRemovedPost(
  context: Devvit.Context
): Promise<boolean> {
    return await getUserPrefBoolean(context, 'defaultLockRemovedPost', (await getAppSettings(context)).defaultLockRemovedPost);
}

/**
 * Default Lock Removed Comment
 */
export async function setDefaultLockRemovedCommentPref(
    context: Devvit.Context,
    value: boolean
  ): Promise<void> {
    await setUserPref(context, 'defaultLockRemovedComment', value);
}

export async function getDefaultLockRemovedComment(
    context: Devvit.Context
  ): Promise<boolean> {
    return await getUserPrefBoolean(context, 'defaultLockRemovedComment', (await getAppSettings(context)).defaultLockRemovedComment);
}

/**
 * Default Lock Removal Reason (comment body)
 */
export async function setDefaultLockRemovalCommentPref(
    context: Devvit.Context,
    value: boolean
  ): Promise<void> {
    await setUserPref(context, 'defaultLockRemovalComment', value);
}

export async function getDefaultLockRemovalComment(
    context: Devvit.Context
  ): Promise<boolean> {
    return await getUserPrefBoolean(context, 'defaultLockRemovalComment', (await getAppSettings(context)).defaultLockRemovalComment);
}

export async function setUserPref(
    context: Devvit.Context,
    key: string,
    value: string | boolean
  ): Promise<void> {
    const userId = context.userId;
    const namespacedKey = `${userId}:${key}`;
    await context.redis.set(namespacedKey, String(value)); // store everything as strings
    console.log(`[Prefs] Saved ${key}=${value} for user ${userId}`);
}

export async function getUserPref(
    context: Devvit.Context,
    key: string,
    defaultValue: string = ''
  ): Promise<string> {
    const userId = context.userId;
    const namespacedKey = `${userId}:${key}`;
    const value = await context.redis.get(namespacedKey);
    if (value === undefined || value === null) return defaultValue;
    return value;
}

export async function getUserPrefBoolean(
    context: Devvit.Context,
    key: string,
    defaultValue = false
  ): Promise<boolean> {
    const userId = context.userId;
    const namespacedKey = `${userId}:${key}`;
    const value = await context.redis.get(namespacedKey);
    if (value === undefined || value === null) return defaultValue;
    return value === 'true'; // convert back to boolean
}

export async function getDefaultSetting(
    context: Devvit.Context,
    prefKey: string,
    globalKey: string
  ): Promise<string> {
    const userPref = await context.redis.get(`${context.userId}:${prefKey}`);
    if (!userPref) return await context.settings.get(globalKey) as string;
    return userPref;
}

export async function clearAllPreferences(context: Devvit.Context) {
  await context.redis.del('defaultPostRemovalReasonDelivery');
  await context.redis.del('defaultCommentRemovalReasonDelivery');
  await context.redis.del('defaultLockRemovedPost');
  await context.redis.del('defaultLockRemovedComment');
  await context.redis.del('defaultLockRemovalComment');
}

export const prefsForm = Devvit.createForm(
  (data) => {
    return {
      fields: [
        {
            type: 'select',
            name: 'defaultPostRemovalReasonDelivery',
            label: 'Default Post Removal Reason Delivery Method',
            helpText: 'By default, it will send post removal reasons the selected way',
            options: [
              { label: 'Comment', value: 'comment' },
              { label: 'Modmail', value: 'modmail' },
            ],
            defaultValue: [data.defaultPostRemovalReasonDelivery],
        },
        {
            type: 'select',
            name: 'defaultCommentRemovalReasonDelivery',
            label: 'Default Comment Removal Reason Delivery Method',
            helpText: 'By default, it will send comment removal reasons the selected way',
            options: [
              { label: 'Comment', value: 'comment' },
              { label: 'Modmail', value: 'modmail' },
            ],
            defaultValue: [data.defaultCommentRemovalReasonDelivery],
        },
        {
            type: 'boolean',
            name: 'defaultLockRemovedPost',
            label: 'Default Lock Removed Post',
            helpText: "By default, lock a post when removed using 'Remove with Multi-Reasons'",
            defaultValue: data.defaultLockRemovedPost,
        },
        {
            type: 'boolean',
            name: 'defaultLockRemovedComment',
            label: 'Default Lock Removed Comment',
            helpText: "By default, lock a comment when removed using 'Remove with Multi-Reasons'",
            defaultValue: data.defaultLockRemovedComment,
        },
        {
            type: 'boolean',
            name: 'defaultLockRemovalComment',
            label: 'Default Lock Removal Reason',
            helpText: "By default, lock a removal reason when leaving as a comment using 'Remove with Multi-Reasons'",
            defaultValue: data.defaultLockRemovalComment,
        },
        {
            type: 'boolean',
            name: 'resetPrefs',
            label: 'Reset Preferences',
            helpText: "Ignores the above and sets your personal preferences back to the current subreddit settings",
            defaultValue: false,
        },
        {
            type: 'boolean',
            name: 'clearAuthorCache',
            label: 'Clear Author Cache',
            helpText: data.hasConfigPerms ? "⚠️ Resets all stored author data on save" : "⛔️ You need `config` perms to rebuld",
            defaultValue: false,
        },
      ],
      title: "RapidRemover Preferences",
      acceptLabel: "Save",
      cancelLabel: "Cancel",
    }
  },
  async ({ values }, context) => {
    if(!values.clearAllPreferences) {
      await setDefaultPostRemovalReasonDeliveryPref(context, values.defaultPostRemovalReasonDelivery[0]);
      await setDefaultCommentRemovalReasonDeliveryPref(context, values.defaultCommentRemovalReasonDelivery[0]);
      await setDefaultLockRemovedPostPref(context, values.defaultLockRemovedPost);
      await setDefaultLockRemovedCommentPref(context, values.defaultLockRemovedComment);
      await setDefaultLockRemovalCommentPref(context, values.defaultLockRemovalComment);
    }
    else {
      await clearAllPreferences(context);
      context.ui.showToast({text:"Preferences resert to default subreddit settings", appearance:'success'});
      return;
    }

    if(values.clearAuthorCache) {
      if(await checkForModPerms(context, ['config'])) {
        await clearAllAuthorBreakdowns(context);
      }
      else {
        context.ui.showToast("'config' perms required to clear author cache, skipped");
      }
    } 

    console.log('------------------------------------------------------------------------');
    console.log("New 'Preferences' Form Submitted");
    console.log('------------------------------------------------------------------------');
    const subreddit = await context.reddit.getCurrentSubreddit();
    console.log('r/' + subreddit.name + ' by u/' + await context.reddit.getCurrentUsername());
    console.log("defaultPostRemovalDeliveryPref: " + values.defaultPostRemovalReasonDelivery[0]);
    console.log("defaultCommentRemovalDeliveryPref: " + values.defaultCommentRemovalReasonDelivery[0]);
    console.log("defaultLockRemovedPost: " + values.defaultLockRemovedPost);
    console.log("defaultLockRemovedComment: " + values.defaultLockRemovedComment);
    console.log("defaultLockRemovalComment: " + values.defaultLockRemovalComment);
    console.log("rebuildAuthorCache: " + values.rebuildAuthorCache);
    console.log('-----------------------------\n');

    context.ui.showToast({text:"Preferences saved!", appearance:'success'});
  }
);

/**
 * Preferences
 */
Devvit.addMenuItem({
  label: "RapidRemover Preferences",
  description:
    "Adjust your settings (doesn't affect other mods)",
  location: "subreddit",
  forUserType: "moderator",
  onPress: async (_, context) => {
    const defaultPostRemovalReasonDelivery = await getDefaultPostRemovalReasonDelivery(context);
    const defaultCommentRemovalReasonDelivery = await getDefaultCommentRemovalReasonDelivery(context);
    const defaultLockRemovedPost = await getDefaultLockRemovedPost(context);
    const defaultLockRemovedComment = await getDefaultLockRemovedComment(context);
    const defaultLockRemovalComment = await getDefaultLockRemovalComment(context);

    const hasConfigPerms = await checkForModPerms(context, ['config']);

    context.ui.showForm(prefsForm , {defaultPostRemovalReasonDelivery, defaultCommentRemovalReasonDelivery, defaultLockRemovedPost, defaultLockRemovedComment, defaultLockRemovalComment, hasConfigPerms});
  },
});