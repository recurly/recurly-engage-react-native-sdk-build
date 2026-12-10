/* eslint-disable react-native/no-inline-styles */

import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  ImageBackground,
  Dimensions,
  Platform,
  TouchableOpacity,
  Text,
} from 'react-native';
import {
  extractModalParams,
  type PathItem,
  type PromptResult,
} from '@recurly/engage-core';
import { getImageCompositeFieldName, modalAlignment } from './utils';
import { usePrompt } from './usePrompt';
import { CloseBar, CustomButton, type ExternalStyles } from './Components';

export const PromptDialog = ({
  path,
  onEvent,
  external,
}: {
  path: PathItem;
  onEvent: (result: PromptResult) => void;
  external?: ExternalStyles;
}) => {
  const modalParams = React.useMemo(
    () =>
      extractModalParams(
        path,
        Dimensions.get('window').width,
        Dimensions.get('window').height
      ),
    [path]
  );
  const {
    modalWidth,
    modalHeight,
    modalPosition,
    button1,
    button2,
    button3,
    buttonWidth,
    buttonWidthPercent,
    buttonHeight,
    buttonBottomPadding,
    buttonBorderRadius,
    buttonBorderColor,
    buttonBorderThickness,
    animationType,
    surveySelected,
    surveyOptionsFontSize,
    surveyOptions,
    fillColor,
    buttonFontSize,
  } = modalParams;
  const imageFieldName = getImageCompositeFieldName();
  const {
    state: { promptMgr, buttonFont },
  } = usePrompt();

  const surveyOrder = React.useMemo(
    () => promptMgr?.getSurveyOrder(path) ?? { order: null, orderString: null },
    [path, promptMgr]
  );
  const displayedSurveyOptions = React.useMemo(
    () =>
      surveyOrder.order
        ? surveyOrder.order.flatMap((position) => {
            const option = surveyOptions[position - 1];
            return option ? [option] : [];
          })
        : surveyOptions,
    [surveyOptions, surveyOrder.order]
  );
  const surveyExtras = {
    surveyOptionOrder: surveyOrder.orderString ?? undefined,
  };

  React.useEffect(() => {
    promptMgr?.onEvent(path, 'impression', onEvent, surveyExtras);
  }, [promptMgr]); // eslint-disable-line react-hooks/exhaustive-deps

  const getModelHeight = () => modalHeight * (Platform.isTV ? 0.75 : 1);

  const [selectedOption, setSelectedOption] = React.useState<string | null>(
    null
  );

  // AIENG-24 single view: the survey modal has no fixed height — it grows
  // with its content up to 95% of the screen, and the option list compacts
  // (smaller font/margins, measured via onLayout) to fit the real space left
  // after the chrome. Authoring UI keeps the 10-option cap.
  const MAX_SCREEN_FRACTION = 0.95;
  const screenHeight = Dimensions.get('window').height;
  const [surveyAreaHeight, setSurveyAreaHeight] = React.useState<number | null>(
    null
  );
  const authoredFontSize = parseFloat(surveyOptionsFontSize) || 14;
  const optionCount = displayedSurveyOptions.length;
  let optionFontSize = authoredFontSize;
  let optionMargin = 4;
  if (surveyAreaHeight && optionCount > 0) {
    const pitch = surveyAreaHeight / optionCount;
    const naturalRow = authoredFontSize * 1.4 + 8;
    if (pitch < naturalRow) {
      optionFontSize = Math.max(12, Math.floor((pitch - 4) / 1.4));
      optionMargin = Math.max(
        2,
        Math.min(4, Math.round((pitch - optionFontSize * 1.4) / 2))
      );
    }
  }

  // @ts-ignore
  const bkImgUrl = path.actions[imageFieldName];
  return (
    <Modal
      animationType={animationType}
      transparent={true}
      visible={true}
      onRequestClose={() =>
        promptMgr?.onEvent(path, 'dismiss', onEvent, surveyExtras)
      }
    >
      <View
        // @ts-ignore
        style={{
          flex: 1,
          ...modalAlignment(modalPosition) /* position */,
        }}
      >
        <ImageBackground
          // @ts-ignore
          source={{
            uri: bkImgUrl ? bkImgUrl : path.actions.rf_settings_bg_image,
          }}
          resizeMode="stretch"
          style={{
            ...styles.modalViewRoot,
            width: modalWidth /* size */,
            ...(surveySelected
              ? {
                  minHeight: getModelHeight(),
                  maxHeight: screenHeight * MAX_SCREEN_FRACTION,
                }
              : { height: getModelHeight() }),
          }}
        >
          <CloseBar
            params={modalParams}
            close={(reason) =>
              promptMgr?.onEvent(path, reason, onEvent, surveyExtras)
            }
            external={{ closeButtonColor: '#000000', ...external }}
          />
          <View style={styles.modalContent}>
            <View
              style={styles.surveyContainer}
              onLayout={(e) => setSurveyAreaHeight(e.nativeEvent.layout.height)}
            >
              {surveySelected &&
                displayedSurveyOptions.map((option, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[styles.radioOption, { marginVertical: optionMargin }]}
                    onPress={() => setSelectedOption(option.value)}
                  >
                    <View
                      style={{
                        ...styles.radioCircle,
                        backgroundColor: fillColor,
                      }}
                    >
                      {selectedOption === option.value && (
                        <View style={styles.radioInner} />
                      )}
                    </View>
                    <Text
                      style={{
                        color: fillColor,
                        fontSize: optionFontSize,
                        marginLeft: 8,
                      }}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>
            <View style={styles.buttonRoot}>
              {
                // @ts-ignore TS2769
                <View style={{ width: buttonWidthPercent ?? buttonWidth }}>
                  <CustomButton
                    title={button1.label ?? ''}
                    titleStyle={{
                      color: button1.textColor,
                      fontSize: buttonFontSize,
                      ...(buttonFont ? { fontFamily: buttonFont } : {}),
                    }}
                    borderStyle={{
                      borderRadius: buttonBorderRadius,
                      borderColor: buttonBorderColor,
                      borderWidth: buttonBorderThickness,
                      height: buttonHeight,
                      marginBottom: buttonBottomPadding,
                      backgroundColor: button1.bgColor,
                    }}
                    onPress={() =>
                      promptMgr?.onEvent(path, 'goal', onEvent, {
                        surveySelection: selectedOption,
                        ...surveyExtras,
                      })
                    }
                  />
                </View>
              }
              {button2 && (
                // @ts-ignore TS2769
                <View style={{ width: buttonWidthPercent ?? buttonWidth }}>
                  <CustomButton
                    title={button2.label ?? ''}
                    titleStyle={{
                      color: button2.textColor,
                      fontSize: buttonFontSize,
                      ...(buttonFont ? { fontFamily: buttonFont } : {}),
                    }}
                    borderStyle={{
                      borderRadius: buttonBorderRadius,
                      borderColor: buttonBorderColor,
                      borderWidth: buttonBorderThickness,
                      height: buttonHeight,
                      marginBottom: buttonBottomPadding,
                      backgroundColor: button2.bgColor,
                    }}
                    onPress={() =>
                      promptMgr?.onEvent(path, 'goal2', onEvent, surveyExtras)
                    }
                  />
                </View>
              )}
              {button3 && (
                // @ts-ignore TS2769
                <View style={{ width: buttonWidthPercent ?? buttonWidth }}>
                  <CustomButton
                    title={button3.label ?? ''}
                    titleStyle={{
                      color: button3.textColor,
                      fontSize: buttonFontSize,
                      ...(buttonFont ? { fontFamily: buttonFont } : {}),
                    }}
                    borderStyle={{
                      borderRadius: buttonBorderRadius,
                      borderColor: buttonBorderColor,
                      borderWidth: buttonBorderThickness,
                      height: buttonHeight,
                      marginBottom: buttonBottomPadding,
                      backgroundColor: button3.bgColor,
                    }}
                    onPress={() =>
                      promptMgr?.onEvent(path, 'decline', onEvent, surveyExtras)
                    }
                  />
                </View>
              )}
            </View>
          </View>
        </ImageBackground>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalViewRoot: {
    backgroundColor: 'white',
  },
  modalContent: {
    flexDirection: 'column',
    flex: 1,
  },
  surveyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
    marginLeft: 20,
    marginTop: 80,
  },
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#000',
  },
  buttonRoot: {
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
});
