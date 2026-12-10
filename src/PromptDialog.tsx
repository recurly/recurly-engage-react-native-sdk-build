/* eslint-disable react-native/no-inline-styles */

import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  ImageBackground,
  ScrollView,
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

  // AIENG-24 single view, measured not estimated: without flex:1 children the
  // modal sizes to its natural content (capped at 95% of the screen). When the
  // cap clips the option rows, they compact against the measured leftover.
  const MAX_SCREEN_FRACTION = 0.95;
  const SURVEY_TOP_MARGIN = 16;
  const MIN_OPTION_FONT = 12;
  const screenHeight = Dimensions.get('window').height;
  const maxHeight = screenHeight * MAX_SCREEN_FRACTION;

  const [modalMeasured, setModalMeasured] = React.useState<number | null>(null);
  const [closeBarHeight, setCloseBarHeight] = React.useState<number | null>(
    null
  );
  const [buttonBlockHeight, setButtonBlockHeight] = React.useState<
    number | null
  >(null);
  const lockedPitchRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    setModalMeasured(null);
    setCloseBarHeight(null);
    setButtonBlockHeight(null);
    lockedPitchRef.current = null;
  }, [path.id, displayedSurveyOptions.length, surveyOptionsFontSize]);

  const authoredFontSize = parseFloat(surveyOptionsFontSize) || 14;
  const optionCount = displayedSurveyOptions.length;
  const rowsNaturalHeight = optionCount * (authoredFontSize * 1.4 + 8);
  const availableForRows =
    surveySelected &&
    modalMeasured !== null &&
    closeBarHeight !== null &&
    buttonBlockHeight !== null
      ? modalMeasured - closeBarHeight - SURVEY_TOP_MARGIN - buttonBlockHeight
      : null;
  const needsCompaction =
    availableForRows !== null && rowsNaturalHeight > availableForRows;
  const pitch = needsCompaction ? availableForRows! / optionCount : null;
  // Below ~21px per row (12px font + 2px margins) the rows cannot fit — the
  // only remaining option is scrolling within the single modal view.
  const scrollFallback = pitch !== null && pitch < MIN_OPTION_FONT * 1.4 + 4;
  let optionFontSize = authoredFontSize;
  let optionMargin = 4;
  if (needsCompaction && pitch !== null && !scrollFallback) {
    // Lock the first measured pitch: re-deriving it from the compacted layout
    // would feed the result back into itself and oscillate.
    if (lockedPitchRef.current === null) {
      lockedPitchRef.current = pitch;
    }
    const lockedPitch = lockedPitchRef.current;
    optionFontSize = Math.max(
      MIN_OPTION_FONT,
      Math.min(authoredFontSize, Math.floor((lockedPitch - 4) / 1.4))
    );
    optionMargin = Math.max(
      2,
      Math.min(4, Math.round((lockedPitch - optionFontSize * 1.4) / 2))
    );
  }

  // Defensive against authoring without button_width / button_width_percent.
  const resolvedButtonWidth =
    buttonWidthPercent ?? (buttonWidth > 0 ? buttonWidth : '90%');

  const surveyMessage = surveySelected
    ? path.actions.rf_retention_message
    : undefined;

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
          onLayout={(e) => setModalMeasured(e.nativeEvent.layout.height)}
          style={{
            ...styles.modalViewRoot,
            width: modalWidth /* size */,
            ...(surveySelected
              ? {
                  minHeight: getModelHeight(),
                  maxHeight,
                }
              : { height: getModelHeight() }),
          }}
        >
          <View
            onLayout={(e) => setCloseBarHeight(e.nativeEvent.layout.height)}
          >
            <CloseBar
              params={modalParams}
              close={(reason) =>
                promptMgr?.onEvent(path, reason, onEvent, surveyExtras)
              }
              external={{ closeButtonColor: '#000000', ...external }}
            />
          </View>
          <View style={styles.modalContent}>
            {surveyMessage && (
              <Text
                style={{
                  color: fillColor,
                  fontSize: authoredFontSize,
                  marginLeft: 20,
                  marginTop: 8,
                }}
              >
                {surveyMessage}
              </Text>
            )}
            <View style={styles.surveyContainer}>
              {surveySelected &&
                (scrollFallback ? (
                  <ScrollView style={styles.surveyScroll}>
                    {displayedSurveyOptions.map((option, index) => (
                      <TouchableOpacity
                        key={index}
                        style={styles.radioOption}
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
                  </ScrollView>
                ) : (
                  displayedSurveyOptions.map((option, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.radioOption,
                        { marginVertical: optionMargin },
                      ]}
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
                  ))
                ))}
            </View>
            <View
              style={styles.buttonRoot}
              onLayout={(e) =>
                setButtonBlockHeight(e.nativeEvent.layout.height)
              }
            >
              {
                // @ts-ignore TS2769
                <View style={{ width: resolvedButtonWidth }}>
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
                <View style={{ width: resolvedButtonWidth }}>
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
                <View style={{ width: resolvedButtonWidth }}>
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
  },
  surveyContainer: {
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
    marginLeft: 20,
    marginTop: 16,
  },
  surveyScroll: {
    alignSelf: 'stretch',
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
    marginTop: 8,
  },
});
