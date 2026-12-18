/**
 * DRAFT Terms of Use and Privacy Policy. Fill in the three values below, have someone qualified
 * review the text, then set `isDraft` to false. Update the policy when the app collects anything new.
 */
export const LEGAL = {
  isDraft: true,
  operator: '[Name of the person or company running Palengkita]',
  contact: '[Contact email]',
  effective: '[Effective date]',
};

export type LegalSection = { heading: string; body: string[] };
export type LegalDocument = { title: string; intro: string; sections: LegalSection[] };

const { operator, contact } = LEGAL;

export const TERMS: LegalDocument = {
  title: 'Terms of Use',
  intro: `These terms apply when you use Palengkita, a cooking and market app run by ${operator}. By creating an account you agree to them. If you do not agree, please do not use the app.`,
  sections: [
    {
      heading: 'What Palengkita does',
      body: [
        'Palengkita helps you find Filipino recipes, plan meals, keep a shopping list and find wet markets and grocery stores.',
      ],
    },
    {
      heading: 'Your account',
      body: [
        'You must be at least 18, or use the app with the permission of a parent or guardian.',
        'Give accurate details and keep your password private. You are responsible for what happens in your account. Tell us if you think someone else is using it.',
      ],
    },
    {
      heading: 'Prices are estimates',
      body: [
        'Prices, totals and budgets shown in the app are estimates. Some are sample figures and not prices seen in any store. Actual prices can be very different.',
        'Always check the price with the seller. We do not sell goods and take no part in what you buy.',
      ],
    },
    {
      heading: 'Recipes, allergies and food safety',
      body: [
        'Dietary filters are based on the ingredients listed in our recipes and can be incomplete or wrong. Do not rely on them if you have an allergy or medical condition. Check every ingredient and product label yourself, and ask a doctor when unsure.',
        'Cooking times and servings are approximate. You are responsible for handling, storing and cooking food safely.',
      ],
    },
    {
      heading: 'Markets and maps',
      body: [
        'Store names and locations come from OpenStreetMap contributors and are available under the Open Database License. A listed place may have moved or closed, and some places are missing. A listing does not mean we are connected with or recommend that business.',
      ],
    },
    {
      heading: 'Using the app properly',
      body: [
        'Do not break the law with the app, try to get into other accounts or our systems, disrupt the service, or copy large amounts of its content by automated means.',
        'We may suspend an account that does any of these.',
      ],
    },
    {
      heading: 'Changes and availability',
      body: [
        'The app is provided as it is. Features may change, and it may sometimes be unavailable or lose data that has not yet synced.',
        'We may update these terms. If a change is important, we will tell you in the app before it applies.',
      ],
    },
    {
      heading: 'Our responsibility',
      body: [
        'As far as the law allows, we are not liable for losses from relying on estimated prices, recipe information or store listings. Nothing here removes rights you have under Philippine law, including consumer protection law.',
      ],
    },
    {
      heading: 'Ending your use',
      body: [
        `You can stop using the app at any time. You can delete your account under Profile, then Edit profile, or by emailing ${contact}.`,
      ],
    },
    {
      heading: 'Law and contact',
      body: [`These terms are governed by the laws of the Republic of the Philippines. Questions: ${contact}.`],
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: 'Privacy Policy',
  intro: `This policy explains what Palengkita collects, why, and the choices you have. ${operator} is responsible for your information. We follow the Data Privacy Act of 2012 (Republic Act No. 10173).`,
  sections: [
    {
      heading: 'What we collect',
      body: [
        'Account: your name, email address and password. The password is stored only in scrambled (hashed) form. If you sign in with Google, we receive your name, email address and profile picture link, not your Google password.',
        'Preferences: your city, budget per serving, cooking time and dietary restriction. A dietary restriction can reveal information about your health, so set one only if you agree to us storing it.',
        'Your activity: saved recipes, weekly meal plan and shopping list.',
        'Technical records: our hosting provider logs details such as your IP address and the time of requests, to run and protect the service.',
      ],
    },
    {
      heading: 'Your location',
      body: [
        'We ask for your phone’s location only when you choose to use it, and you can refuse and pick a city instead. It is used on your phone to show distances to markets and stores. We do not send or save your exact location on our servers.',
        'The map is loaded from OpenStreetMap, which receives your IP address and the map area being shown. If you are using your location, that area is around you.',
        'A city you pick from the list is saved to your account.',
      ],
    },
    {
      heading: 'Why we use it',
      body: [
        'To sign you in, save your recipes, plan and list, apply your preferences, show nearby places, send password reset emails and keep the service secure.',
        'We rely on your consent and on what is needed to provide the app you asked for. We do not sell your information, show ads or use tracking or analytics tools.',
      ],
    },
    {
      heading: 'Who else handles it',
      body: [
        'Supabase hosts our database and sign-in, on servers in Japan.',
        'Google, only if you choose to sign in with it.',
        'OpenStreetMap provides map images, and unpkg provides the map software. Both receive your IP address when a map loads.',
        'These providers may process information outside the Philippines. We may also disclose information when the law requires it.',
      ],
    },
    {
      heading: 'Stored on your device',
      body: [
        'To work with a weak signal, the app keeps your sign-in, city, shopping list, plan and saved recipes on your device. Some of this can remain after you sign out. Deleting the app removes it.',
      ],
    },
    {
      heading: 'How long we keep it',
      body: [
        'We keep your account information while your account exists. You can delete your account under Profile, then Edit profile. This removes it and the data linked to it from our database. Copies in our hosting provider’s backups and logs may remain for a limited time, and we keep anything the law requires.',
      ],
    },
    {
      heading: 'Your rights',
      body: [
        'You may ask to see, correct, download or delete your information, object to how it is used, or withdraw your consent. You can change your name, city, password and preferences in the app.',
        `For anything else, email ${contact}. You may also complain to the National Privacy Commission.`,
      ],
    },
    {
      heading: 'Security',
      body: [
        'Information is sent over encrypted connections, and each account can reach only its own saved data. No system is completely secure.',
      ],
    },
    {
      heading: 'Changes and contact',
      body: [`We will update this page when our practices change and tell you about important changes. Contact: ${contact}.`],
    },
  ],
};
