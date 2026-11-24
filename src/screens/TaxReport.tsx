import React, { useEffect } from 'react';

export default function TaxReport({ navigation }: any) {
  useEffect(() => {
    navigation.replace('AccountCenter', { initialTab: 'Tax & TDS' });
  }, [navigation]);

  return null;
}
