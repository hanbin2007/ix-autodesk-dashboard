import { KeyValueList, Stack, Text } from '@ixa/ui';

/** Content of the menu's About panel (iX ix-menu-about). */
export function AboutPanel() {
  return (
    <Stack gap={60}>
      <Text variant="body-paragraph" as="p">
        Plant operations shows output, energy, alarms and maintenance for one site. It is a demo built on @ixa/ui, a React
        framework for the iX 6 in Autodesk Colors design system. All data is mock data.
      </Text>
      <KeyValueList
        items={[
          { label: 'Version', value: '0.1.0' },
          { label: 'Design system', value: 'iX 6 in Autodesk Colors' },
          { label: 'Icons', value: 'Siemens iX icons 4.0.0 (MIT)' },
        ]}
      />
      <Text variant="body-sm" tone="secondary" as="p">
        Unofficial: neither Siemens nor Autodesk made or endorses this application.
      </Text>
    </Stack>
  );
}
