import { Devvit, SettingScope} from "@devvit/public-api";
import './RemovalReasons';
import './RedditUtils';
import './Preferences';

Devvit.configure({
  redditAPI: true,
});

const originalLog = console.log;
console.log = (...args: any[]) => {
  const now = new Date();
  const timestamp = now.toLocaleString();
  originalLog.apply(console, [`[${timestamp}]`, ...args]);
};
const originalError = console.error;
console.error = (...args: any[]) => {
  const now = new Date();
  const timestamp = now.toLocaleString();
  originalError.apply(console, [`[${timestamp}]`, ...args]);
};
const originalWarn= console.warn;
console.warn = (...args: any[]) => {
  const now = new Date();
  const timestamp = now.toLocaleString();
  originalWarn.apply(console, [`[${timestamp}]`, ...args]);
};
const originalDebug= console.debug;
console.debug = (...args: any[]) => {
  const now = new Date();
  const timestamp = now.toLocaleString();
  originalDebug.apply(console, [`[${timestamp}]`, ...args]);
};

Devvit.addSettings(
[
  {
    type: 'select',
    name: 'defaultPostRemovalReasonDelivery',
    label: 'Default Post Removal Reason Delivery Method',
    helpText: 'By default, it will send post removal reasons the selected way (Will use each mod\'s preference set in RapidRemover Preference form first)',
    options: [
      { label: 'Comment', value: 'comment' },
      { label: 'Modmail', value: 'modmail' },
    ],
    defaultValue: ['comment'],
    scope: SettingScope.Installation,
    multiSelect: false,
    onValidate: async ({ value }) => {
      if (value?.length === 0) {
        return 'You must select an option.';
      }
    },
  },
  {
    type: 'select',
    name: 'defaultCommentRemovalReasonDelivery',
    label: 'Default Comment Removal Reason Delivery Method',
    helpText: 'By default, it will send comment removal reasons the selected way (Will use each mod\'s preference set in RapidRemover Preference form first)',
    options: [
      { label: 'Comment', value: 'comment' },
      { label: 'Modmail', value: 'modmail' },
    ],
    defaultValue: ['modmail'],
    scope: SettingScope.Installation,
    multiSelect: false,
    onValidate: async ({ value }) => {
      if (value?.length === 0) {
        return 'You must select an option.';
      }
    },
  },
  {
    type: 'boolean',
    name: 'defaultLockRemovedPost',
    label: 'Default Lock Removed Post',
    helpText: "Lock a post when removed using 'Remove with Multi-Reasons' (Will use each mod's preference set in RapidRemover Preference form first)",
    defaultValue: false,
    scope: SettingScope.Installation,
  },
  {
    type: 'boolean',
    name: 'defaultLockRemovedComment',
    label: 'Default Lock Removed Comment',
    helpText: "Lock a comment when removed using 'Remove with Multi-Reasons' (Will use each mod's preference set in RapidRemover Preference form first)",
    defaultValue: false,
    scope: SettingScope.Installation,
  },
  {
    type: 'boolean',
    name: 'defaultLockRemovalComment',
    label: 'Default Lock Removal Reason',
    helpText: "Lock a removal reason when leaving as a comment using 'Remove with Multi-Reasons' (Will use each mod's preference set in RapidRemover Preference form first)",
    defaultValue: false,
    scope: SettingScope.Installation,
  },
  {
    type: 'paragraph',
    name: 'removalReasonHeader',
    label: 'Multi-Removal Reason Header',
    helpText: "This will be written at the start when using 'Remove with Multi-Reasons'. Supports {count}, {author}, {kind}, {link}, {url}, {subreddit}, and Saved Response macro placeholders. Example {count} usage: '{count} reason(s)' will become '1 reason', '2 reasons', etc.",
    scope: SettingScope.Installation,
  },
  {
    type: 'paragraph',
    name: 'removalReasonFooter',
    label: 'Multi-Removal Reason Footer',
    helpText: "This will be written at the end when using 'Remove with Multi-Reasons'. Supports {count}, {author}, {kind}, {link}, {url}, {subreddit}, and Saved Response macro placeholders. Example {count} usage: '{count} reason(s)' will become '1 reason', '2 reasons', etc.",
    scope: SettingScope.Installation,
  },
  {
    type: 'paragraph',
    name: 'removalReasonHeaderToFilter',
    label: "Existing Removal Reason Header (to filter out)",
    helpText: "If you've added a header to your saved removal reasons (for example, 'Hi, this post was removed') that needs to be filtered out, paste it here. Leave blank if you don't have a header that needs to be filtered.",
    scope: SettingScope.Installation,
  },
  {
    type: 'paragraph',
    name: 'removalReasonFooterToFilter',
    label: 'Existing Removal Reason Footer (to filter out)',
    helpText: "If you've added a footer to your saved removal reasons (for example, 'Send a modmail if there are any questions.') that needs to be filtered out, paste it here. Leave blank if you don't have a footer that needs to be filtered.",
    scope: SettingScope.Installation,
  },
  {
		name: "repeatOffenderRemovalThreshold",
		type: "number",
		label: "Removals / Spam Threshold for Repeat Offender",
		defaultValue: 3,
		helpText: "Number of removal/spam actions before a user is marked as a repeat offender (⚠️) in User Breakdown."
	},
	{
		name: "repeatOffenderBanThreshold",
		type: "number",
		label: "Bans Threshold for Repeat Offender",
		defaultValue: 1,
		helpText: "Number of bans before a user is marked as a repeat offender (⚠️) in User Breakdown."
	},
	{
		name: "repeatOffenderMuteThreshold",
		type: "number",
		label: "Mutes Threshold for Repeat Offender",
		defaultValue: 2,
		helpText: "Number of mutes before a user is marked as a repeat offender (⚠️) in User Breakdown."
	},
	{
		name: "socialMedialFlaggedDomains",
		type: "string",
		label: "Social Media Profile Link Domains to Flag",
		defaultValue: '',
		helpText: "Comma separated (like 'onlyfans,facebook'). Any domains in a profile's social media links to flag (⚠️) in User Breakdown."
	},
]);

export interface AppSettings {
	// Post & comment removal delivery
	defaultPostRemovalReasonDelivery: 'comment' | 'modmail';
	defaultCommentRemovalReasonDelivery: 'comment' | 'modmail';

	// Lock settings
	defaultLockRemovedPost: boolean;
	defaultLockRemovedComment: boolean;
	defaultLockRemovalComment: boolean;

	// Multi-reason headers/footers
	removalReasonHeader?: string;
	removalReasonFooter?: string;
	removalReasonHeaderToFilter?: string;
	removalReasonFooterToFilter?: string;

	// Repeat offender thresholds
	repeatOffenderRemovalThreshold: number;
	repeatOffenderBanThreshold: number;
	repeatOffenderMuteThreshold: number;

  //Flagged profile social media links
  socialMedialFlaggedDomains: string;

  //how many seconds until Devvit times out execution
  devvitExecutionTimeoutSeconds: number;
}

/**
 * Fetch all app settings in one go
 */
export async function getAppSettings(context: Devvit.Context): Promise<AppSettings> {
	const defaultPostRemovalReasonDelivery = (await context.settings.get('defaultPostRemovalReasonDelivery')) as 'comment' | 'modmail' ?? 'comment';
	const defaultCommentRemovalReasonDelivery = (await context.settings.get('defaultCommentRemovalReasonDelivery')) as 'comment' | 'modmail' ?? 'modmail';

	const defaultLockRemovedPost = (await context.settings.get('defaultLockRemovedPost')) as boolean ?? false;
	const defaultLockRemovedComment = (await context.settings.get('defaultLockRemovedComment')) as boolean ?? false;
	const defaultLockRemovalComment = (await context.settings.get('defaultLockRemovalComment')) as boolean ?? false;

	const removalReasonHeader = (await context.settings.get('removalReasonHeader')) as string ?? '';
	const removalReasonFooter = (await context.settings.get('removalReasonFooter')) as string ?? '';
	const removalReasonHeaderToFilter = (await context.settings.get('removalReasonHeaderToFilter')) as string ?? '';
	const removalReasonFooterToFilter = (await context.settings.get('removalReasonFooterToFilter')) as string ?? '';

	const repeatOffenderRemovalThreshold = parseInt((await context.settings.get('repeatOffenderRemovalThreshold')) as string ?? '3', 10);
	const repeatOffenderBanThreshold = parseInt((await context.settings.get('repeatOffenderBanThreshold')) as string ?? '1', 10);
	const repeatOffenderMuteThreshold = parseInt((await context.settings.get('repeatOffenderMuteThreshold')) as string ?? '2', 10);

	const socialMedialFlaggedDomains = (await context.settings.get('socialMedialFlaggedDomains')) as string ?? '';
  const devvitExecutionTimeoutSeconds = parseInt((await context.settings.get('devvitExecutionTimeoutSeconds')) as string ?? '30', 10);

	return {
		defaultPostRemovalReasonDelivery,
		defaultCommentRemovalReasonDelivery,
		defaultLockRemovedPost,
		defaultLockRemovedComment,
		defaultLockRemovalComment,
		removalReasonHeader,
		removalReasonFooter,
		removalReasonHeaderToFilter,
		removalReasonFooterToFilter,
		repeatOffenderRemovalThreshold,
		repeatOffenderBanThreshold,
		repeatOffenderMuteThreshold,
    socialMedialFlaggedDomains,
    devvitExecutionTimeoutSeconds
	};
}

export default Devvit;
